import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Results } from "@electric-sql/pglite";

/* Tests only: the real migrations on a real Postgres, with the parts Supabase provides stubbed. */

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  -- The most permissive defaults Supabase has shipped with.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated, service_role;
  grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
`;

export type Who = { role: "anon" | "authenticated" | "service_role"; user?: string };
export type Row = Record<string, unknown>;

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const folder = join(process.cwd(), "supabase/migrations");
  for (const file of readdirSync(folder).sort()) await db.exec(readFileSync(join(folder, file), "utf8"));

  /** Runs one statement the way PostgREST does: with the caller's role and token. */
  async function run(who: Who, sql: string, params: unknown[] = []): Promise<Row[]> {
    const result: Results<Row> = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [who.user ? JSON.stringify({ sub: who.user }) : ""]);
      await tx.exec(`set local role ${who.role}`);
      return tx.query<Row>(sql, params);
    });
    return result.rows;
  }

  async function addUser(id: string): Promise<string> {
    await db.query("insert into auth.users (id) values ($1)", [id]);
    const { rows } = await db.query<{ id: string }>("select id from public.makers where user_id = $1", [id]);
    return rows[0]!.id;
  }

  return { db, run, addUser };
}
