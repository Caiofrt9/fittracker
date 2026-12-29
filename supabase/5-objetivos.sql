-- FitTracker — atualização: objetivos de força (barras e flexões seguidas). Pode rodar mais de uma vez.
create table if not exists public.objetivos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  objetivo text not null check (objetivo in ('barra5','barra10','flexao10')),
  data date not null,
  criado_em timestamptz not null default now(),
  primary key (user_id, objetivo)
);
alter table public.objetivos enable row level security;
drop policy if exists "dono" on public.objetivos;
create policy "dono" on public.objetivos for all using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.objetivos from anon;
grant select, insert, update, delete on public.objetivos to authenticated;
