-- Chegou um pagamento com outro valor: há dinheiro para devolver, então o pedido não vence nem é esquecido.
-- Ele espera o dono, que cancela e devolve.

create or replace function public.loja_registra_pagamento(segredo text, codigo text, recibo text, estado text, valor numeric)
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
  elsif estado = 'devolvido' and (p.situacao in ('pago', 'cancelado') or p.cobranca ->> 'estado' = 'valor-errado') and p.cobranca ->> 'recibo' = recibo then
    update interno.pedidos x set situacao = 'devolvido', cobranca = x.cobranca || jsonb_build_object('estado', 'devolvido')
      where x.numero = p.numero returning * into p;
    insert into interno.avisos (numero, tipo, detalhe) values (p.numero, 'cancelado', 'devolvido') on conflict do nothing;
  elsif estado = 'recusado' and p.situacao = 'aguardando' and p.cobranca ->> 'estado' is distinct from 'valor-errado' then
    update interno.pedidos x set cobranca = x.cobranca || jsonb_build_object('estado', 'recusado', 'recibo', recibo)
      where x.numero = p.numero returning * into p;
  end if;
  return interno.ficha(p);
end $$;

create or replace function public.loja_vence_pedidos(segredo text, horas int, codigo text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; begin
  perform interno.confere_servidor(segredo);
  with vencidos as (
    update interno.pedidos x set situacao = 'cancelado', cobranca = x.cobranca || '{"estado": "vencido"}'
    where x.situacao = 'aguardando' and x.cobranca ->> 'estado' is distinct from 'valor-errado' and x.criado <= now() - make_interval(hours => horas)
      and (loja_vence_pedidos.codigo is null or x.codigo = loja_vence_pedidos.codigo) returning x.numero)
  insert into interno.avisos (numero, tipo) select numero, 'cancelado' from vencidos on conflict do nothing;
  get diagnostics n = row_count;
  delete from interno.tentativas where janela < now() - interval '1 day';
  return n;
end $$;
