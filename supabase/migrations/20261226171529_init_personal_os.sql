-- 2027 Personal OS: schema iniziale. Ogni riga appartiene a auth.uid().
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  grade_target numeric(4,2) not null default 8 check (grade_target between 1 and 10)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target numeric(4,2) not null default 8 check (target between 1 and 10),
  unique (id, user_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'attivo' check (status in ('idea','attivo','pausa','pubblicato')),
  technologies text not null default '',
  next_step text not null default '',
  unique (id, user_id)
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  days text not null default '1234567' check (days ~ '^[1-7]{1,7}$'), -- 1 = lunedì
  essential boolean not null default false, -- resta nel Minimum Day
  paused boolean not null default false,
  unique (id, user_id)
);

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null,
  day date not null,
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade,
  unique (habit_id, day)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  day date not null default current_date,
  kind text not null default 'altro' check (kind in ('compito','recupero','studio','coding','fitness','sociale','altro')),
  subject_id uuid,
  priority boolean not null default false,
  done boolean not null default false,
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete set null (subject_id)
);

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subject_id uuid not null,
  value numeric(4,2) not null check (value between 1 and 10),
  weight numeric(4,2) not null default 1 check (weight > 0 and weight <= 5),
  day date not null default current_date,
  kind text not null default 'scritto' check (kind in ('scritto','orale','pratico')),
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete cascade
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subject_id uuid not null,
  day date not null,
  kind text not null default 'verifica' check (kind in ('verifica','interrogazione')),
  topics text not null default '',
  done boolean not null default false,
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete cascade
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subject_id uuid,
  day date not null default current_date,
  minutes int not null check (minutes between 1 and 600),
  notes text not null default '',
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete set null (subject_id)
);

create table public.development_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid,
  day date not null default current_date,
  minutes int not null check (minutes between 1 and 600),
  mode text not null default 'learning' check (mode in ('learning','building','review')),
  topic text not null check (char_length(topic) between 1 and 160),
  activity text not null default '',
  result text not null default '',
  learned text not null default '',
  errors text not null default '',
  next_step text not null default '',
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id)
);

create table public.fitness_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  kind text not null check (kind in ('corsa','palestra','sport','mobilita','recupero')),
  minutes int not null default 0 check (minutes between 0 and 600),
  done boolean not null default false,
  notes text not null default ''
);

create table public.social_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  kind text not null default 'esperienza' check (kind in ('diario','esperienza','riflessione','attivita','decisione')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default ''
);

create table public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  area text not null check (area in ('tecnica','scuola','fisico','sociale','autocontrollo')),
  title text not null check (char_length(title) between 1 and 160),
  target_date date not null default date '2027-12-31',
  status text not null default 'attivo' check (status in ('attivo','raggiunto','cambiato'))
);

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  kind text not null default 'idea' check (kind in ('impresa','progetto','competenza','visione','idea')),
  body text not null default ''
);

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  minutes int not null check (minutes between 1 and 240),
  activity text not null check (char_length(activity) between 1 and 160),
  first_step text not null default '',
  result text not null default '',
  distractions text not null default ''
);

create table public.daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null default current_date,
  mode text not null default 'normal' check (mode in ('normal','minimum')),
  phone_minutes int check (phone_minutes between 0 and 1440),
  sleep_hours numeric(4,2) check (sleep_hours between 0 and 16),
  journal text not null default '',
  unique (user_id, day)
);

create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  done_text text not null default '',
  learned text not null default '',
  focus_lost text not null default '',
  postponed text not null default '',
  relations text not null default '',
  important_people text not null default '',
  improve text not null default '',
  priority_1 text not null default '',
  priority_2 text not null default '',
  priority_3 text not null default '',
  unique (user_id, week_start)
);

-- RLS, permessi, timestamp e indici uguali per tutte le tabelle
do $$
declare t text;
begin
  foreach t in array array['profiles','subjects','projects','habits','habit_completions','tasks','grades','exams',
    'study_sessions','development_sessions','fitness_sessions','social_entries','personal_goals','ideas',
    'focus_sessions','daily_metrics','weekly_reviews']
  loop
    execute format('alter table public.%I add column created_at timestamptz not null default now(), add column updated_at timestamptz not null default now()', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create index on public.%I (user_id, created_at)', t);
  end loop;
end $$;
