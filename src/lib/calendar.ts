// Calendario come vista: aggrega eventi, attività, verifiche e allenamenti senza copiarli.
import type { Data, Row } from "./types";
import { addDays, monday, weekday } from "./util";

export type Item = {
  key: string; id: string; kind: "evento" | "attività" | "scadenza" | "verifica" | "fitness";
  title: string; day: string; start?: string; end?: string; href: string; done: boolean;
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export function occursOn(e: Row, day: string): boolean {
  const first = String(e.day);
  if (day < first || (e.repeat_until && day > String(e.repeat_until))) return false;
  const every = Number(e.repeat_interval ?? 1) || 1;
  switch (e.repeat) {
    case "daily": return daysBetween(first, day) % every === 0;
    case "weekly":
      return String(e.repeat_days || weekday(first)).includes(String(weekday(day))) && (daysBetween(monday(first), monday(day)) / 7) % every === 0;
    case "monthly": { // il 31 salta i mesi più corti
      const months = (Number(day.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(first.slice(5, 7));
      return day.slice(8) === first.slice(8) && months % every === 0;
    }
    default: return day === first;
  }
}

const str = (v: unknown) => (v ? String(v) : undefined);

export function itemsOn(data: Data, day: string): Item[] {
  const subject = (id: unknown) => String(data.subjects.find((s) => s.id === id)?.name ?? "");
  const item = (kind: Item["kind"], r: Row, title: string, href: string, start?: unknown, end?: unknown): Item =>
    ({ key: `${kind}:${r.id}:${day}`, id: r.id, kind, title, day, href, start: str(start), end: str(end), done: r.done === true });
  return [
    ...data.calendar_events.filter((e) => occursOn(e, day)).map((e) => item("evento", e, String(e.title), "/calendario", e.start_time, e.end_time)),
    ...data.tasks.filter((t) => t.day === day).map((t) => item("attività", t, String(t.title), "/calendario", t.time, endOf(t.time, t.estimate_min))),
    ...data.tasks.filter((t) => t.due_date === day && t.day !== day && !t.done).map((t) => item("scadenza", t, String(t.title), "/calendario")),
    ...data.exams.filter((e) => e.day === day).map((e) => item("verifica", e, `${subject(e.subject_id)} · ${e.kind}`, "/scuola", e.time)),
    ...data.fitness_sessions.filter((f) => f.day === day).map((f) => item("fitness", f, String(f.kind), "/fitness", f.time, endOf(f.time, f.minutes))),
  ].sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99") || a.title.localeCompare(b.title));
}

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function endOf(start: unknown, minutes: unknown) {
  if (!start || !minutes) return undefined;
  return toTime(Math.min(23 * 60 + 59, toMinutes(String(start)) + Number(minutes)));
}

/** Solo durate dichiarate: ciò che non ne ha viene contato a parte, non stimato. */
export function load(data: Data, day: string, from = "08:00", to = "22:00") {
  const items = itemsOn(data, day).filter((i) => i.kind !== "scadenza");
  const lo = toMinutes(from), hi = toMinutes(to);
  const spans = items.filter((i) => i.start && i.end)
    .map((i) => [Math.max(lo, toMinutes(i.start!)), Math.min(hi, toMinutes(i.end!))] as [number, number])
    .filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let busy = 0, reached = lo;
  for (const [a, b] of spans) {
    busy += Math.max(0, b - Math.max(a, reached));
    reached = Math.max(reached, b);
  }
  const unplaced = data.tasks.filter((t) => t.day === day && !t.done && !t.time).reduce((s, t) => s + Number(t.estimate_min ?? 0), 0);
  const unknown = items.filter((i) => !i.done && (!i.start || !i.end) && !(i.kind === "attività" && data.tasks.some((t) => t.id === i.id && !t.time && t.estimate_min))).length;
  const free = Math.max(0, hi - lo - busy);
  return { busy, free, unplaced, unknown, overloaded: unplaced > free };
}

/** Settimane intere (lunedì–domenica) che coprono il mese di `day`. */
export function monthGrid(day: string): string[] {
  const first = `${day.slice(0, 7)}-01`;
  const out: string[] = [];
  for (let d = monday(first); out.length % 7 !== 0 || out.length === 0 || d.slice(0, 7) <= day.slice(0, 7); d = addDays(d, 1)) out.push(d);
  return out;
}
