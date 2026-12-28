// Ordine = dipendenze (i genitori prima): usato per ripristinare i backup.
export const TABLES = [
  "profiles", "subjects", "projects", "habits", "habit_schedules", "habit_completions", "tasks", "calendar_events", "grades", "exams",
  "study_sessions", "development_sessions", "fitness_sessions", "social_entries", "personal_goals",
  "ideas", "focus_sessions", "daily_metrics", "weekly_reviews",
] as const;
export type Table = (typeof TABLES)[number];
export type Value = string | number | boolean | null;
export type Row = { id: string } & Record<string, Value>;
export type Data = Record<Table, Row[]>;
export const emptyData = (): Data => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data;
