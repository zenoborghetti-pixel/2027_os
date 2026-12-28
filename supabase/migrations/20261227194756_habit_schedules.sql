-- Storico delle frequenze: cambiare i giorni non riscrive il passato. Annullare: drop table public.habit_schedules;
create table public.habit_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null,
  valid_from date not null,
  days text not null check (days ~ '^[1-7]{1,7}$'),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  unique (habit_id, valid_from)
);
create trigger touch before update on public.habit_schedules for each row execute function public.touch_updated_at();
alter table public.habit_schedules enable row level security;
create policy own_rows on public.habit_schedules for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.habit_schedules from anon, authenticated;
grant select, insert, update, delete on public.habit_schedules to authenticated;
create index on public.habit_schedules (user_id, created_at);
