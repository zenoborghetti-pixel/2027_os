alter table public.tasks add column time text check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.exams add column time text check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.fitness_sessions add column time text check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');