-- "Esqueci minha senha": um link de uma hora para quem já é da equipe. Só o servidor pede, e só ele recebe o
-- código, para mandar ao e-mail da própria pessoa. null = esse e-mail não é de ninguém da equipe.
create function public.loja_pede_senha(segredo text, email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare codigo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  endereco text := lower(btrim(email)); e interno.equipe; begin
  perform interno.confere_servidor(segredo);
  select q.* into e from interno.equipe q join auth.users u on u.id = q.pessoa where u.email = endereco;
  if e.pessoa is null then return null; end if;
  delete from interno.convites c where c.email = endereco and c.usado is null;
  insert into interno.convites (resumo, email, nome, papel, vence)
    values (interno.resumo(codigo), endereco, e.nome, e.papel, now() + interval '1 hour');
  return jsonb_build_object('nome', e.nome, 'codigo', codigo);
end $$;

revoke execute on function public.loja_pede_senha(text, text) from public, anon, authenticated;
grant execute on function public.loja_pede_senha(text, text) to anon;
