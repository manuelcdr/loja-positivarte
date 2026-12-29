-- O que o dono muda no painel sem mexer no código: preços, descontos (também o do Pix) e materiais em falta.
-- Uma linha por assunto (os nomes estão em src/regras/ajustes.ts). Sem linha, vale o de sempre.
-- Quem confere os valores é o servidor; aqui só entra objeto, e pequeno.

create table interno.ajustes (
  nome text primary key check (length(nome) between 1 and 100),
  valor jsonb not null check (jsonb_typeof(valor) = 'object' and length(valor::text) <= 2000),
  mudou timestamptz not null default now()
);
alter table interno.ajustes enable row level security;

create function interno.ajustes() returns jsonb language sql stable set search_path = ''
  as $$ select coalesce(jsonb_object_agg(a.nome, a.valor), '{}') from interno.ajustes a $$;

create function public.loja_ajustes(segredo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform interno.confere_servidor(segredo);
  return interno.ajustes();
end $$;

-- valor nulo apaga a linha: volta o de sempre
create function public.painel_guarda_ajuste(nome text, valor jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  if valor is null or jsonb_typeof(valor) = 'null' then
    delete from interno.ajustes a where a.nome = painel_guarda_ajuste.nome;
  else
    insert into interno.ajustes as a (nome, valor) values (painel_guarda_ajuste.nome, painel_guarda_ajuste.valor)
      on conflict on constraint ajustes_pkey do update set valor = excluded.valor, mudou = now();
  end if;
  return interno.ajustes();
end $$;

-- com desconto no Pix, trocar o jeito de pagar muda o total. Só enquanto ninguém pagou
create function public.loja_troca_pagamento(segredo text, codigo text, pagamento text, valores jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_servidor(segredo);
  update interno.pedidos x set pagamento = loja_troca_pagamento.pagamento, valores = loja_troca_pagamento.valores
    where x.codigo = loja_troca_pagamento.codigo and x.situacao = 'aguardando' returning * into p;
  return case when p.numero is null then null else interno.ficha(p) end;
end $$;

revoke execute on function interno.ajustes() from public, anon, authenticated;
revoke execute on function public.loja_ajustes(text), public.loja_troca_pagamento(text, text, text, jsonb),
  public.painel_guarda_ajuste(text, jsonb) from public, anon, authenticated;
grant execute on function public.loja_ajustes(text), public.loja_troca_pagamento(text, text, text, jsonb) to anon;
grant execute on function public.painel_guarda_ajuste(text, jsonb) to authenticated;
