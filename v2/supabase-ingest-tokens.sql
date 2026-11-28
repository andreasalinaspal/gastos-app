-- Tokens de ingesta por usuaria (Qori). Correr una vez en Supabase → SQL Editor.
-- Solo guarda el HASH del token; el valor real lo ve ella una sola vez en la app.
create table if not exists public.ingest_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  label text not null default 'Sin nombre',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists ingest_tokens_user_idx on public.ingest_tokens (user_id);

alter table public.ingest_tokens enable row level security;

create policy "tokens: leo los mios" on public.ingest_tokens
  for select using (auth.uid() = user_id);
create policy "tokens: creo los mios" on public.ingest_tokens
  for insert with check (auth.uid() = user_id);
create policy "tokens: borro los mios" on public.ingest_tokens
  for delete using (auth.uid() = user_id);
-- Sin política de update: last_used_at lo escribe solo el servidor (service role).
