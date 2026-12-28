import type { Data, Row } from "./types";
import { addDays, iso } from "./util";

// Le chiavi storiche (tecnica, scuola…) restano: nessun dato da convertire.
const DEFAULT_AREAS: [string, string][] = [
  ["autocontrollo", "Personal Growth"], ["scuola", "Education"], ["tecnica", "Programming & Technology"],
  ["fisico", "Fitness & Healthy Habits"], ["sociale", "Relationships"], ["progetti", "Personal Projects"],
];
export type Area = { key: string; name: string; hidden: boolean; id?: string };
export function areas(data: Data): Area[] {
  const custom = new Map(data.life_areas.map((a) => [String(a.key), { key: String(a.key), name: String(a.name), hidden: a.hidden === true, id: a.id }]));
  const base = DEFAULT_AREAS.map(([key, name]) => custom.get(key) ?? { key, name, hidden: false });
  return [...base, ...[...custom.values()].filter((a) => !DEFAULT_AREAS.some(([k]) => k === a.key))];
}

export const goalProjects = (data: Data, goalId: string) => {
  const stones = new Set(data.milestones.filter((m) => m.goal_id === goalId).map((m) => m.id));
  return data.projects.filter((p) => p.goal_id === goalId || stones.has(String(p.milestone_id)));
};
export const goalTasks = (data: Data, goalId: string) => {
  const projects = new Set(goalProjects(data, goalId).map((p) => p.id));
  return data.tasks.filter((t) => t.goal_id === goalId || projects.has(String(t.project_id)));
};
const ratio = (rows: Row[]) => rows.filter((r) => r.done === true).length / rows.length;

export type Progress = { value: number | null; source: string };
/** Solo dati dichiarati: senza dati il valore è null, mai stimato. */
export function progress(data: Data, goal: Row): Progress {
  if (goal.status === "raggiunto") return { value: 1, source: "segnato come completato" };
  const last = data.goal_checkins.filter((c) => c.goal_id === goal.id)
    .sort((a, b) => `${b.day}${b.created_at}`.localeCompare(`${a.day}${a.created_at}`))[0];
  if (last) return { value: Number(last.percent) / 100, source: `aggiornamento del ${last.day}` };
  const stones = data.milestones.filter((m) => m.goal_id === goal.id);
  if (stones.length) return { value: ratio(stones), source: `${stones.filter((s) => s.done).length}/${stones.length} milestone` };
  const tasks = goalTasks(data, goal.id);
  if (tasks.length) return { value: ratio(tasks), source: `${tasks.filter((t) => t.done).length}/${tasks.length} attività` };
  return { value: null, source: "nessun dato" };
}

const days = (a: string, b: string) => (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000;
export const startOf = (goal: Row) => {
  const born = goal.created_at ? iso(new Date(String(goal.created_at))) : "2027-01-01";
  return born > "2027-01-01" || String(goal.target_date) < "2027-01-01" ? born : "2027-01-01";
};
/** Quota di tempo trascorsa tra inizio e scadenza (0–1). */
export const elapsed = (goal: Row, today: string) => {
  const from = startOf(goal), total = days(from, String(goal.target_date));
  return total > 0 ? Math.max(0, Math.min(1, days(from, today) / total)) : today >= String(goal.target_date) ? 1 : 0;
};

const open = (g: Row) => g.status === "attivo" || g.status === "non_iniziato";
/** Perché un obiettivo richiede attenzione, o stringa vuota. */
export function attention(data: Data, goal: Row, today: string): string {
  if (!open(goal)) return "";
  if (String(goal.target_date) < today) return "scadenza superata";
  const p = progress(data, goal).value;
  if (p !== null && elapsed(goal, today) - p > 0.2) return "in ritardo rispetto al tempo trascorso";
  const since = addDays(today, -21);
  const touched = [goal, ...goalTasks(data, goal.id), ...data.milestones.filter((m) => m.goal_id === goal.id), ...data.goal_checkins.filter((c) => c.goal_id === goal.id)]
    .some((r) => String(r.updated_at ?? r.created_at ?? today).slice(0, 10) >= since);
  return touched ? "" : "nessuna attività da 3 settimane";
}
/** Prossimi traguardi: milestone aperte e obiettivi di periodo, per scadenza. */
export function upcomingGoals(data: Data, today: string, limit = 3) {
  return [
    ...data.milestones.filter((m) => !m.done && m.due_date && String(m.due_date) >= today).map((m) => ({ id: m.id, title: String(m.title), day: String(m.due_date) })),
    ...data.personal_goals.filter((g) => open(g) && g.level && g.level !== "main" && String(g.target_date) >= today).map((g) => ({ id: g.id, title: String(g.title), day: String(g.target_date) })),
  ].sort((a, b) => a.day.localeCompare(b.day)).slice(0, limit);
}
