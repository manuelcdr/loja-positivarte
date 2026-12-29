-- Cupons de desconto. As regras de cada um são conferidas pelo servidor (src/regras/cupons.ts). Aqui fica só o que
-- precisa ser decidido na hora de criar o pedido, com duas pessoas comprando ao mesmo tempo: se ainda dá para usar.

create table interno.cupons (
  codigo text primary key check (codigo ~ '^[A-Z0-9]{3,20}$'),
  regra jsonb not null check (jsonb_typeof(regra) = 'object' and length(regra::text) <= 1000),
  criado timestamptz not null default now()
);
alter table interno.cupons enable row level security;

-- cada pedido guarda o cupom que usou, nos valores: apagar o cupom não muda o que já foi vendido
create index pedidos_com_cupom on interno.pedidos ((valores #>> '{cupom,codigo}')) where valores ? 'cupom';

-- pedido cancelado devolve o uso. O que ainda espera o pagamento segura
create function interno.pedidos_do_cupom(codigo text) returns setof interno.pedidos language sql stable set search_path = ''
as $$
  select * from interno.pedidos p where p.valores ? 'cupom' and p.valores #>> '{cupom,codigo}' = pedidos_do_cupom.codigo
    and p.situacao in ('aguardando', 'pago')
$$;

create function interno.cupom(c interno.cupons) returns jsonb language sql stable set search_path = ''
as $$
  select c.regra || jsonb_build_object('codigo', c.codigo, 'usos', (select count(*) from interno.pedidos_do_cupom(c.codigo)))
$$;

create function public.loja_cupom(segredo text, codigo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform interno.confere_servidor(segredo);
  return (select interno.cupom(c) from interno.cupons c where c.codigo = loja_cupom.codigo);
end $$;

create or replace function public.loja_cria_pedido(segredo text, dados jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; c interno.cupons; usado text := dados #>> '{valores,cupom,codigo}'; begin
  perform interno.confere_servidor(segredo);
  -- quem usa o mesmo cupom ao mesmo tempo espera a vez aqui
  if usado is not null then select * into c from interno.cupons x where x.codigo = usado for update; end if;
  -- a mesma compra enviada de novo não gasta outro uso
  select * into p from interno.pedidos where chave = (dados ->> 'chave')::uuid;
  if p.numero is not null then return interno.ficha(p); end if;
  if usado is not null then
    if c.codigo is null or not coalesce((c.regra ->> 'ligado')::boolean, false) then
      raise exception 'cupom desligado' using errcode = 'CUP01';
    end if;
    if (c.regra ->> 'limite')::int > 0
      and (select count(*) from interno.pedidos_do_cupom(usado)) >= (c.regra ->> 'limite')::int then
      raise exception 'cupom esgotado' using errcode = 'CUP02';
    end if;
    if (c.regra ->> 'umPorPessoa')::boolean and exists (select 1 from interno.pedidos_do_cupom(usado) x
      where x.entrega ->> 'email' = dados #>> '{entrega,email}' or x.entrega ->> 'cpf' = dados #>> '{entrega,cpf}') then
      raise exception 'cupom repetido' using errcode = 'CUP03';
    end if;
  end if;
  insert into interno.pedidos (chave, itens, entrega, envio, pagamento, valores, teste)
    values ((dados ->> 'chave')::uuid, dados -> 'itens', dados -> 'entrega', dados -> 'envio', dados ->> 'pagamento',
      dados -> 'valores', coalesce((dados ->> 'teste')::boolean, true))
    on conflict (chave) do nothing returning * into p;
  if p.numero is null then
    select * into strict p from interno.pedidos where chave = (dados ->> 'chave')::uuid;
    return interno.ficha(p);
  end if;
  insert into interno.passos (numero, etapa) values (p.numero, 'novo');
  insert into interno.avisos (numero, tipo) values (p.numero, 'recebido');
  return interno.ficha(p);
end $$;

create function public.painel_cupons() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  return (select coalesce(jsonb_agg(interno.cupom(c) order by c.criado desc, c.codigo), '[]') from interno.cupons c);
end $$;

-- falso = era para ser novo, e já existe um com esse código
create function public.painel_guarda_cupom(codigo text, regra jsonb, novo boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  if novo then
    insert into interno.cupons (codigo, regra) values (painel_guarda_cupom.codigo, painel_guarda_cupom.regra)
      on conflict on constraint cupons_pkey do nothing;
    return found;
  end if;
  update interno.cupons c set regra = painel_guarda_cupom.regra where c.codigo = painel_guarda_cupom.codigo;
  if not found then raise exception 'cupom apagado' using errcode = 'CUP01'; end if;
  return true;
end $$;

create function public.painel_apaga_cupom(codigo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  delete from interno.cupons c where c.codigo = painel_apaga_cupom.codigo;
end $$;

revoke execute on function interno.pedidos_do_cupom(text), interno.cupom(interno.cupons) from public, anon, authenticated;
revoke execute on function public.loja_cupom(text, text), public.painel_cupons(),
  public.painel_guarda_cupom(text, jsonb, boolean), public.painel_apaga_cupom(text) from public, anon, authenticated;
grant execute on function public.loja_cupom(text, text) to anon;
grant execute on function public.painel_cupons(), public.painel_guarda_cupom(text, jsonb, boolean),
  public.painel_apaga_cupom(text) to authenticated;
