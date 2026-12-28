-- 2027 core: obiettivi gerarchici, principi, aree di vita, report settimanali.
-- Solo aggiunte e allargamento di due CHECK: nessun dato viene modificato o cancellato.
-- Applicare PRIMA o DOPO il deploy: il client nasconde le funzioni finché le tabelle mancano.

-- Obiettivi: si estende personal_goals (niente tabella doppia)
alter table public.personal_goals drop constraint personal_goals_area_check;
alter table public.personal_goals add constraint personal_goals_area_check check (char_length(area) between 1 and 40);
alter table public.personal_goals drop constraint personal_goals_status_check;
alter table public.personal_goals add constraint personal_goals_status_check check (status in ('non_iniziato','attivo','raggiunto','sospeso','cambiato'));
alter table public.personal_goals add constraint personal_goals_id_user_key unique (id, user_id);
alter table public.personal_goals
  add column description text not null default '',
  add column outcome text not null default '',
  add column priority smallint not null default 2 check (priority between 1 and 3),
  add column level text not null default 'main' check (level in ('main','quarterly','monthly')),
  add column parent_id uuid check (parent_id <> id),
  add foreign key (parent_id, user_id) references public.personal_goals (id, user_id) on delete set null (parent_id);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  title text not null check (char_length(title) between 1 and 160),
  due_date date,
  done boolean not null default false,
  unique (id, user_id),
  foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete cascade
);
create table public.goal_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  day date not null default current_date,
  percent smallint not null check (percent between 0 and 100),
  note text not null default '',
  foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete cascade
);
create table public.life_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (char_length(key) between 1 and 40),
  name text not null check (char_length(name) between 1 and 60),
  hidden boolean not null default false,
  unique (user_id, key)
);

-- Gerarchia Goal → Milestone → Project → Task e collegamenti del calendario
alter table public.projects
  add column goal_id uuid, add column milestone_id uuid,
  add foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete set null (goal_id),
  add foreign key (milestone_id, user_id) references public.milestones (id, user_id) on delete set null (milestone_id);
alter table public.tasks add constraint tasks_id_user_key unique (id, user_id);
alter table public.tasks
  add column project_id uuid, add column goal_id uuid,
  add foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id),
  add foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete set null (goal_id);
alter table public.calendar_events
  add column task_id uuid, add column project_id uuid, add column goal_id uuid,
  add foreign key (task_id, user_id) references public.tasks (id, user_id) on delete set null (task_id),
  add foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id),
  add foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete set null (goal_id);
alter table public.daily_metrics drop constraint daily_metrics_mode_check;
alter table public.daily_metrics add constraint daily_metrics_mode_check check (mode in ('full','normal','minimum'));

-- Principi: scritti solo dall'utente; lo storico lo registra il database
create table public.principles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  highlighted boolean not null default false,
  position int not null default 0,
  unique (id, user_id)
);
create table public.principle_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  principle_id uuid not null,
  goal_id uuid, habit_id uuid, task_id uuid,
  check (num_nonnulls(goal_id, habit_id, task_id) = 1),
  foreign key (principle_id, user_id) references public.principles (id, user_id) on delete cascade,
  foreign key (goal_id, user_id) references public.personal_goals (id, user_id) on delete cascade,
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);
create table public.reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  body text not null check (char_length(body) between 1 and 5000)
);
create table public.principle_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  principle_id uuid not null,
  action text not null check (action in ('creato','modificato','eliminato')),
  title text not null,
  description text not null default ''
);
create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  body text not null,
  unique (user_id, week_start)
);

do $$
declare t text;
begin
  foreach t in array array['milestones','goal_checkins','life_areas','principles','principle_links','reflections','principle_revisions','weekly_reports']
  loop
    execute format('alter table public.%I add column created_at timestamptz not null default now(), add column updated_at timestamptz not null default now()', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create index on public.%I (user_id, created_at)', t);
  end loop;
end $$;
-- lo storico non si riscrive
revoke update, delete on public.principle_revisions from authenticated;

create function public.log_principle() returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.principles;
begin
  if tg_op = 'UPDATE' and (new.title, new.description) is not distinct from (old.title, old.description) then return new; end if;
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  -- cancellazione dell'account: l'utente non esiste più, niente storico
  if exists (select 1 from auth.users where id = r.user_id) then
    insert into public.principle_revisions (user_id, principle_id, action, title, description)
    values (r.user_id, r.id, case tg_op when 'INSERT' then 'creato' when 'UPDATE' then 'modificato' else 'eliminato' end, r.title, r.description);
  end if;
  return r;
end $$;
revoke all on function public.log_principle() from public, anon, authenticated;
create trigger log after insert or update or delete on public.principles for each row execute function public.log_principle();
