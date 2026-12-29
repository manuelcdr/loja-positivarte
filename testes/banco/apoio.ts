import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MIGRACOES = resolve(import.meta.dirname, '../../supabase/migrations');

/** O que o Supabase já traz pronto, só o que as migrações usam. */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema extensions; create extension pgcrypto schema extensions;
  create schema auth; grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
  create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text unique, encrypted_password text,
    email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz,
    confirmation_token text, recovery_token text, email_change_token_new text, email_change text, is_sso_user boolean not null default false);
  create table auth.identities (id uuid primary key, user_id uuid not null references auth.users on delete cascade, provider_id text not null,
    provider text not null, identity_data jsonb not null, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
  create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users on delete cascade);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
`;

export const SEGREDO = 'segredo-de-teste';

/** Um Postgres de verdade, só na memória, com as mesmas migrações da loja. */
export async function criaBanco() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE);
  for (const nome of readdirSync(MIGRACOES).sort())
    await db.exec(readFileSync(resolve(MIGRACOES, nome), 'utf8'));
  await db.query(`insert into interno.segredos values ('servidor', interno.resumo($1))`, [SEGREDO]);

  /** Chama como a internet chamaria: sem nome (anon) ou como a pessoa que entrou. */
  const chama = <T = any>(funcao: string, dados: Record<string, unknown> = {}, pessoa?: string) =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify(pessoa ? { sub: pessoa } : {}),
      ]);
      await tx.exec(`set local role ${pessoa ? 'authenticated' : 'anon'}`);
      const nomes = Object.keys(dados);
      const { rows } = await tx.query<{ r: T }>(
        `select public.${funcao}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`,
        Object.values(dados),
      );
      return rows[0].r;
    });
  const servidor = <T = any>(funcao: string, dados: Record<string, unknown> = {}) =>
    chama<T>(funcao, { segredo: SEGREDO, ...dados });
  return { db, chama, servidor };
}
export type Banco = Awaited<ReturnType<typeof criaBanco>>;
