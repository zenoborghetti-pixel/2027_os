-- Applicata in produzione il 28/12/2026 (20261228110926). Non rieseguire.
-- Annullare: drop table public.calendar_events; alter table public.tasks drop column due_date, drop column estimate_min;
--            alter table public.profiles drop column day_start, drop column day_end;
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  day date not null,
  start_time text check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time text check (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  location text not null default '',
  notes text not null default '',
  repeat text not null default 'none' check (repeat in ('none','daily','weekly','monthly')),
  repeat_interval smallint not null default 1 check (repeat_interval between 1 and 52),
  repeat_days text check (repeat_days ~ '^[1-7]{1,7}$'),
  repeat_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time is null or (start_time is not null and end_time > start_time)),
  check (repeat_until is null or repeat_until >= day)
);
create trigger touch before update on public.calendar_events for each row execute function public.touch_updated_at();
alter table public.calendar_events enable row level security;
create policy own_rows on public.calendar_events for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.calendar_events from anon, authenticated;
grant select, insert, update, delete on public.calendar_events to authenticated;
create index on public.calendar_events (user_id, created_at);

alter table public.tasks
  add column due_date date,
  add column estimate_min int check (estimate_min between 1 and 1440);
alter table public.profiles
  add column day_start text check (day_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column day_end text check (day_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
