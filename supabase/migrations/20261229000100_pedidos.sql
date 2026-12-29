-- Os pedidos da loja e quem cuida deles.
-- As tabelas ficam em "interno", que a internet não alcança. Tudo passa pelas funções daqui de baixo:
--   loja_*    só o servidor da loja usa, com um segredo que nunca vai para o navegador
--   painel_*  só quem entrou com senha e está na equipe usa

create schema if not exists interno;
revoke all on schema interno from public;

create table interno.segredos (
  nome text primary key,
  -- só o resumo: quem ler o banco não descobre o segredo
  resumo text not null
);

create table interno.equipe (
  pessoa uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (length(nome) between 1 and 80),
  papel text not null check (papel in ('dono', 'oficina')),
  desde timestamptz not null default now()
);

create table interno.convites (
  resumo text primary key,
  email text not null,
  nome text not null check (length(nome) between 1 and 80),
  papel text not null check (papel in ('dono', 'oficina')),
  vence timestamptz not null default now() + interval '7 days',
  usado timestamptz
);

create sequence interno.numero_do_pedido start 1001;

create table interno.pedidos (
  numero bigint primary key default nextval('interno.numero_do_pedido'),
  -- vai no link de quem comprou. Comprido e sorteado, para ninguém adivinhar o dos outros
  codigo text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- sorteada no aparelho antes de enviar: tocar duas vezes em finalizar não faz dois pedidos
  chave uuid not null unique,
  itens jsonb not null check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) between 1 and 50),
  entrega jsonb not null,
  envio jsonb not null,
  pagamento text not null check (pagamento in ('pix', 'cartao')),
  -- em reais, como foi cobrado: mudar o preço da loja depois não muda o pedido
  valores jsonb not null check ((valores ->> 'total')::numeric > 0),
  situacao text not null default 'aguardando' check (situacao in ('aguardando', 'pago', 'cancelado', 'devolvido')),
  cobranca jsonb not null default '{}',
  rastreio text not null default '',
  nota text not null default '',
  -- compra feita antes de a loja abrir: pode ser apagada
  teste boolean not null default true,
  criado timestamptz not null default now()
);
create index on interno.pedidos (criado desc);

create table interno.passos (
  id bigint generated always as identity primary key,
  numero bigint not null references interno.pedidos (numero) on delete cascade,
  etapa text not null check (etapa in ('novo', 'producao', 'embalar', 'postar', 'enviado', 'entregue')),
  em timestamptz not null default now(),
  quem uuid references auth.users (id) on delete set null,
  -- voltar uma etapa não apaga: guarda que aconteceu
  desfeito timestamptz
);
create index on interno.passos (numero, id);
create index on interno.passos (quem);

-- a fila dos e-mails. Se o envio falhar, ele tenta de novo depois
create table interno.avisos (
  id bigint generated always as identity primary key,
  numero bigint not null references interno.pedidos (numero) on delete cascade,
  tipo text not null check (tipo in ('recebido', 'pago', 'enviado', 'cancelado')),
  detalhe text not null default '',
  mandar timestamptz not null default now(),
  tentativas int not null default 0,
  mandado timestamptz,
  como text not null default '',
  unique (numero, tipo, detalhe)
);
create index on interno.avisos (mandar) where mandado is null;

create table interno.tentativas (
  chave text not null,
  janela timestamptz not null,
  quantas int not null default 1,
  primary key (chave, janela)
);

-- nem com permissão no esquema dá para ler direto: nenhuma tabela tem regra que libere
alter table interno.segredos enable row level security;
alter table interno.equipe enable row level security;
alter table interno.convites enable row level security;
alter table interno.pedidos enable row level security;
alter table interno.passos enable row level security;
alter table interno.avisos enable row level security;
alter table interno.tentativas enable row level security;

-- ---------- ajudantes ----------

create function interno.resumo(texto text) returns text language sql immutable set search_path = ''
  as $$ select encode(sha256(convert_to(texto, 'UTF8')), 'hex') $$;

create function interno.confere_servidor(segredo text) returns void language plpgsql stable set search_path = ''
as $$ begin
  if not exists (select 1 from interno.segredos s where s.nome = 'servidor' and s.resumo = interno.resumo(segredo)) then
    raise exception 'não autorizado' using errcode = '42501';
  end if;
end $$;

create function interno.papel() returns text language sql stable set search_path = ''
  as $$ select papel from interno.equipe where pessoa = (select auth.uid()) $$;

create function interno.confere_equipe(so_dono boolean default false) returns text language plpgsql stable set search_path = ''
as $$ declare p text := interno.papel(); begin
  if p is null or (so_dono and p <> 'dono') then raise exception 'não autorizado' using errcode = '42501'; end if;
  return p;
end $$;

create function interno.ms(t timestamptz) returns bigint language sql immutable set search_path = ''
  as $$ select (extract(epoch from t) * 1000)::bigint $$;

create function interno.etapa(n bigint) returns text language sql stable set search_path = ''
  as $$ select etapa from interno.passos where numero = n and desfeito is null order by id desc limit 1 $$;

-- o pedido no formato de src/tipos.ts
create function interno.ficha(p interno.pedidos) returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'numero', p.numero, 'codigo', p.codigo, 'itens', p.itens, 'entrega', p.entrega, 'envio', p.envio,
    'pagamento', p.pagamento, 'valores', p.valores, 'situacao', p.situacao, 'cobranca', p.cobranca,
    'rastreio', p.rastreio, 'nota', p.nota, 'teste', p.teste, 'criado', interno.ms(p.criado),
    'historico', (select jsonb_agg(jsonb_build_object('etapa', x.etapa, 'em', interno.ms(x.em)) order by x.id)
      from interno.passos x where x.numero = p.numero and x.desfeito is null),
    'avisos', coalesce((select jsonb_agg(jsonb_build_object('tipo', a.tipo, 'em', interno.ms(a.mandado), 'como', a.como)
      order by a.id) from interno.avisos a where a.numero = p.numero), '[]'))
$$;

-- quem está na bancada precisa do endereço para postar, e só: sem valores, documento nem contato
create function interno.ficha_para(p interno.pedidos, papel text) returns jsonb language sql stable set search_path = ''
as $$
  select case when papel = 'dono' then interno.ficha(p)
    else (interno.ficha(p) - 'valores' - 'cobranca' - 'codigo' - 'nota' - 'avisos')
      || jsonb_build_object('entrega', p.entrega - 'email' - 'cpf' - 'telefone') end
$$;

-- ---------- o que o servidor da loja usa ----------

create function public.loja_cria_pedido(segredo text, dados jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_servidor(segredo);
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

create function public.loja_pedido(segredo text, codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_servidor(segredo);
  return (select interno.ficha(p) from interno.pedidos p where p.codigo = loja_pedido.codigo);
end $$;

create function public.loja_guarda_cobranca(segredo text, codigo text, cobranca jsonb, pagamento text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_servidor(segredo);
  update interno.pedidos x set cobranca = x.cobranca || loja_guarda_cobranca.cobranca,
      pagamento = coalesce(loja_guarda_cobranca.pagamento, x.pagamento)
    where x.codigo = loja_guarda_cobranca.codigo returning * into p;
  return case when p.numero is null then null else interno.ficha(p) end;
end $$;

-- o serviço de pagamento pode avisar duas vezes, fora de ordem ou com valor errado. Nada disso pode bagunçar o pedido
create function public.loja_registra_pagamento(segredo text, codigo text, recibo text, estado text, valor numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_servidor(segredo);
  select * into p from interno.pedidos x where x.codigo = loja_registra_pagamento.codigo for update;
  if p.numero is null then return null; end if;
  if estado = 'aprovado' then
    if p.situacao in ('pago', 'devolvido') then
      if p.cobranca ->> 'recibo' is distinct from recibo then
        update interno.pedidos x set cobranca = x.cobranca || jsonb_build_object('repetido', recibo)
          where x.numero = p.numero returning * into p;
      end if;
    elsif valor is distinct from (p.valores ->> 'total')::numeric then
      update interno.pedidos x set cobranca = x.cobranca || jsonb_build_object('estado', 'valor-errado', 'recibo', recibo, 'recebido', valor)
        where x.numero = p.numero returning * into p;
    elsif p.situacao = 'aguardando' then
      update interno.pedidos x set situacao = 'pago', cobranca = x.cobranca || jsonb_build_object('estado', 'aprovado', 'recibo', recibo, 'em', interno.ms(now()))
        where x.numero = p.numero returning * into p;
      insert into interno.avisos (numero, tipo) values (p.numero, 'pago') on conflict do nothing;
    else
      -- pagou depois de o pedido vencer: alguém precisa ver e devolver ou reabrir
      update interno.pedidos x set cobranca = x.cobranca || jsonb_build_object('estado', 'pago-depois', 'recibo', recibo, 'em', interno.ms(now()))
        where x.numero = p.numero returning * into p;
    end if;
  elsif estado = 'devolvido' and p.situacao in ('pago', 'cancelado') and p.cobranca ->> 'recibo' = recibo then
    update interno.pedidos x set situacao = 'devolvido', cobranca = x.cobranca || jsonb_build_object('estado', 'devolvido')
      where x.numero = p.numero returning * into p;
    insert into interno.avisos (numero, tipo, detalhe) values (p.numero, 'cancelado', 'devolvido') on conflict do nothing;
  elsif estado = 'recusado' and p.situacao = 'aguardando' then
    update interno.pedidos x set cobranca = x.cobranca || jsonb_build_object('estado', 'recusado', 'recibo', recibo)
      where x.numero = p.numero returning * into p;
  end if;
  return interno.ficha(p);
end $$;

-- com o código, só esse pedido: é como se testa um Pix vencido sem esperar um dia
create function public.loja_vence_pedidos(segredo text, horas int, codigo text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; begin
  perform interno.confere_servidor(segredo);
  with vencidos as (
    update interno.pedidos x set situacao = 'cancelado', cobranca = x.cobranca || '{"estado": "vencido"}'
    where x.situacao = 'aguardando' and x.criado <= now() - make_interval(hours => horas)
      and (loja_vence_pedidos.codigo is null or x.codigo = loja_vence_pedidos.codigo) returning x.numero)
  insert into interno.avisos (numero, tipo) select numero, 'cancelado' from vencidos on conflict do nothing;
  get diagnostics n = row_count;
  delete from interno.tentativas where janela < now() - interval '1 day';
  return n;
end $$;

-- cada aviso sai daqui para um servidor só, e volta para a fila se ninguém disser que mandou
create function public.loja_pega_avisos(segredo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare lista jsonb; begin
  perform interno.confere_servidor(segredo);
  with pegos as (
    update interno.avisos a set tentativas = a.tentativas + 1, mandar = now() + interval '10 minutes'
    where a.id in (select b.id from interno.avisos b where b.mandado is null and b.mandar <= now() and b.tentativas < 6
      order by b.id limit 20 for update skip locked)
    returning a.id, a.numero, a.tipo)
  select jsonb_agg(jsonb_build_object('id', g.id, 'tipo', g.tipo, 'pedido', interno.ficha(p)) order by g.id) into lista
    from pegos g join interno.pedidos p on p.numero = g.numero;
  return coalesce(lista, '[]');
end $$;

create function public.loja_aviso_feito(segredo text, id bigint, como text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_servidor(segredo);
  update interno.avisos a set mandado = now(), como = loja_aviso_feito.como where a.id = loja_aviso_feito.id;
end $$;

-- verdadeiro = pode. Conta por janela de tempo, para ninguém fazer mil pedidos nem testar mil senhas
create function public.loja_limite(segredo text, chave text, maximo int, segundos int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int; begin
  perform interno.confere_servidor(segredo);
  insert into interno.tentativas as t (chave, janela)
    values (interno.resumo(loja_limite.chave), to_timestamp(floor(extract(epoch from now()) / segundos) * segundos))
    on conflict on constraint tentativas_pkey do update set quantas = t.quantas + 1 returning t.quantas into n;
  return n <= maximo;
end $$;

create function public.loja_convite(segredo text, codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_servidor(segredo);
  return (select jsonb_build_object('nome', c.nome, 'email', c.email) from interno.convites c
    where c.resumo = interno.resumo(codigo) and c.usado is null and c.vence > now());
end $$;

-- cria a entrada da pessoa com a senha que ela escolheu, ou troca a senha de quem já tem
create function public.loja_aceita_convite(segredo text, codigo text, senha text) returns text
language plpgsql security definer set search_path = '' as $$
declare c interno.convites; quem uuid; begin
  perform interno.confere_servidor(segredo);
  if senha is null or length(senha) < 10 or length(convert_to(senha, 'UTF8')) > 72 then
    raise exception 'senha fora do tamanho' using errcode = '22023';
  end if;
  update interno.convites x set usado = now()
    where x.resumo = interno.resumo(codigo) and x.usado is null and x.vence > now() returning * into c;
  if c.email is null then return null; end if;
  select id into quem from auth.users where email = c.email and not is_sso_user;
  if quem is null then
    quem := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
      raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', quem, 'authenticated', 'authenticated', c.email,
      extensions.crypt(senha, extensions.gen_salt('bf', 10)), now(), '{"provider": "email", "providers": ["email"]}', '{}',
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), quem, quem::text, 'email',
      jsonb_build_object('sub', quem::text, 'email', c.email, 'email_verified', true, 'phone_verified', false), now(), now(), now());
  else
    -- alguém pode ter aberto conta com esse e-mail sem confirmar: a senha dela deixa de valer
    update auth.users set encrypted_password = extensions.crypt(senha, extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = quem;
    delete from auth.sessions where user_id = quem;
  end if;
  insert into interno.equipe (pessoa, nome, papel) values (quem, c.nome, c.papel)
    on conflict (pessoa) do update set nome = excluded.nome, papel = excluded.papel;
  return c.email;
end $$;

-- ---------- o que o painel usa ----------

create function public.painel_eu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nome', e.nome, 'papel', e.papel, 'email', u.email)
  from interno.equipe e join auth.users u on u.id = e.pessoa where e.pessoa = (select auth.uid())
$$;

-- todos os que ainda pedem trabalho, e os últimos cem já resolvidos
create function public.painel_pedidos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare quem text := interno.confere_equipe(); begin
  return (select coalesce(jsonb_agg(interno.ficha_para(x.pedido, quem) order by (x.pedido).numero), '[]') from (
    select q as pedido from (
      select o as q, row_number() over (partition by resolvido order by o.numero desc) as ordem, resolvido
      from interno.pedidos o cross join lateral (select o.situacao in ('cancelado', 'devolvido')
        or interno.etapa(o.numero) = 'entregue' as resolvido) r
      where quem = 'dono' or o.situacao = 'pago') y
    where not resolvido or ordem <= 100) x);
end $$;

create function public.painel_pedido(numero bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p text := interno.confere_equipe(); begin
  return (select interno.ficha_para(o, p) from interno.pedidos o
    where o.numero = painel_pedido.numero and (p = 'dono' or o.situacao = 'pago'));
end $$;

-- "de" é a etapa que a pessoa estava vendo: se outra já mexeu, nada muda e a tela se atualiza
create function public.painel_muda_etapa(numero bigint, de text, para text, rastreio text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  papel text := interno.confere_equipe();
  ordem constant text[] := array['novo', 'producao', 'embalar', 'postar', 'enviado', 'entregue'];
  passo int := array_position(ordem, para) - array_position(ordem, de);
  rastro text := upper(btrim(rastreio));
  p interno.pedidos;
begin
  select * into p from interno.pedidos o where o.numero = painel_muda_etapa.numero for update;
  if p.numero is null or p.situacao <> 'pago' then raise exception 'pedido parado' using errcode = 'P0001'; end if;
  if interno.etapa(p.numero) <> de then raise exception 'mudou antes' using errcode = '40001'; end if;
  if passo = 1 then
    if para = 'enviado' then
      if rastro = '' or length(rastro) > 40 then raise exception 'falta o rastreio' using errcode = '22023'; end if;
      update interno.pedidos o set rastreio = rastro where o.numero = p.numero returning * into p;
      -- espera um pouco: dá tempo de desfazer um toque errado antes de o e-mail sair
      insert into interno.avisos (numero, tipo, detalhe, mandar) values (p.numero, 'enviado', rastro, now() + interval '2 minutes')
        on conflict do nothing;
    end if;
    insert into interno.passos (numero, etapa, quem) values (p.numero, para, (select auth.uid()));
  elsif passo = -1 then
    update interno.passos x set desfeito = now()
      where x.id = (select max(y.id) from interno.passos y where y.numero = p.numero and y.desfeito is null);
    if de = 'enviado' then
      delete from interno.avisos a where a.numero = p.numero and a.tipo = 'enviado' and a.mandado is null and a.tentativas = 0;
    end if;
  else
    raise exception 'uma etapa por vez' using errcode = '22023';
  end if;
  return interno.ficha_para(p, papel);
end $$;

create function public.painel_cancela(numero bigint, devolvido boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_equipe(true);
  update interno.pedidos o set situacao = case when o.situacao = 'pago' then 'devolvido' else 'cancelado' end,
      cobranca = o.cobranca || jsonb_build_object('estado', case when o.situacao = 'pago' then 'devolvido' else 'cancelado' end)
    where o.numero = painel_cancela.numero and (o.situacao = 'aguardando' or (devolvido and o.situacao = 'pago')) returning * into p;
  if p.numero is null then raise exception 'pedido parado' using errcode = 'P0001'; end if;
  delete from interno.avisos a where a.numero = p.numero and a.mandado is null;
  insert into interno.avisos (numero, tipo, detalhe)
    values (p.numero, 'cancelado', case when p.situacao = 'devolvido' then 'devolvido' else '' end) on conflict do nothing;
  return interno.ficha(p);
end $$;

create function public.painel_guarda_nota(numero bigint, nota text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p interno.pedidos; begin
  perform interno.confere_equipe(true);
  update interno.pedidos o set nota = left(btrim(painel_guarda_nota.nota), 60) where o.numero = painel_guarda_nota.numero returning * into p;
  return interno.ficha(p);
end $$;

-- só os de teste: um pedido de verdade nunca se apaga
create function public.painel_apaga_testes() returns int
language plpgsql security definer set search_path = '' as $$
declare n int; begin
  perform interno.confere_equipe(true);
  delete from interno.pedidos where teste;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.painel_equipe() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  return jsonb_build_object(
    'pessoas', (select jsonb_agg(jsonb_build_object('id', e.pessoa, 'nome', e.nome, 'papel', e.papel, 'email', u.email,
      'eu', e.pessoa = (select auth.uid())) order by e.desde) from interno.equipe e join auth.users u on u.id = e.pessoa),
    'convites', coalesce((select jsonb_agg(jsonb_build_object('nome', c.nome, 'papel', c.papel, 'email', c.email,
      'vence', interno.ms(c.vence)) order by c.vence) from interno.convites c where c.usado is null and c.vence > now()), '[]'));
end $$;

-- o código só aparece aqui, uma vez. Convidar de novo o mesmo e-mail invalida o convite anterior
create function public.painel_convida(nome text, email text, papel text) returns text
language plpgsql security definer set search_path = '' as $$
declare codigo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  endereco text := lower(btrim(email)); begin
  perform interno.confere_equipe(true);
  if endereco !~ '^\S+@\S+\.\S+$' or length(endereco) > 200 then raise exception 'e-mail errado' using errcode = '22023'; end if;
  delete from interno.convites c where c.email = endereco and c.usado is null;
  insert into interno.convites (resumo, email, nome, papel) values (interno.resumo(codigo), endereco, btrim(nome), painel_convida.papel);
  return codigo;
end $$;

create function public.painel_tira_pessoa(pessoa uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  -- quem está tirando é dono: não deixando tirar a si mesmo, sempre sobra um
  if painel_tira_pessoa.pessoa = (select auth.uid()) then raise exception 'não dá para tirar você' using errcode = '22023'; end if;
  delete from interno.equipe e where e.pessoa = painel_tira_pessoa.pessoa;
  if found then delete from auth.users u where u.id = painel_tira_pessoa.pessoa; end if;
end $$;

create function public.painel_desconvida(email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.confere_equipe(true);
  delete from interno.convites c where c.email = lower(btrim(painel_desconvida.email)) and c.usado is null;
end $$;

-- ---------- quem pode chamar o quê ----------

revoke execute on all functions in schema interno from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as nome, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'loja\_%' or p.proname like 'painel\_%')
  loop
    execute format('grant execute on function %s to %I', f.nome, case when f.proname like 'loja\_%' then 'anon' else 'authenticated' end);
  end loop;
end $$;
-- função nova começa fechada, em vez de aberta para a internet
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;
