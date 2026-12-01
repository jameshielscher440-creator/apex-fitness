-- APEX optional cloud sync schema
-- Run in Supabase SQL Editor.
-- state_key values: training, nutrition, focus, ai (AI assistant settings).

create table if not exists public.user_app_state (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  state_key text not null,
  payload jsonb not null,
  updated_at timestamptz default now(),
  unique (user_id, state_key)
);

alter table public.user_app_state enable row level security;

create policy "Users can read own app state"
  on public.user_app_state
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own app state"
  on public.user_app_state
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own app state"
  on public.user_app_state
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own app state"
  on public.user_app_state
  for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists user_app_state_user_id_idx on public.user_app_state (user_id);
create index if not exists user_app_state_updated_at_idx on public.user_app_state (updated_at);
