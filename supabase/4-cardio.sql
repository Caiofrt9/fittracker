-- FitTracker — atualização: cardio separado do treino (corda e corrida). Pode rodar mais de uma vez.
create table if not exists public.cardios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('corda','corrida')),
  minutos int check (minutos between 1 and 600),
  km numeric(5,2) check (km > 0 and km <= 100),
  criado_em timestamptz not null default now(),
  unique (user_id, data, tipo)
);
alter table public.cardios enable row level security;
drop policy if exists "dono" on public.cardios;
create policy "dono" on public.cardios for all using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.cardios from anon;
grant select, insert, update, delete on public.cardios to authenticated;
