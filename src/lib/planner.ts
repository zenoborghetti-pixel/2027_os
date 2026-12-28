// Smart Daily Planner: propone orari, non scrive nulla. Si applica solo dopo conferma.
import { itemsOn, toMinutes, toTime } from "./calendar";
import type { Data, Row } from "./types";
import { addDays } from "./util";

export type Mode = "full" | "normal" | "minimum";
export const MODES: Record<Mode, { label: string; fill: number; horizon: number; max: number }> = {
  full: { label: "Full", fill: 0.9, horizon: 7, max: 12 },
  normal: { label: "Normal", fill: 0.7, horizon: 2, max: 8 },
  minimum: { label: "Minimum", fill: 0.4, horizon: 0, max: 3 },
};
const BUFFER = 10;
export type Candidate = { id: string; title: string; minutes: number | null; priority: boolean; due: string; day: string; goalPriority: number };
export type Slot = Candidate & { start: string; end: string };
export type Plan = { slots: Slot[]; skipped: (Candidate & { why: string })[]; free: number };

/** Intervalli liberi tra from e to. Un impegno con orario ma senza fine blocca 60 minuti. */
export function freeSlots(data: Data, day: string, from: number, to: number, ignore = new Set<string>()): [number, number][] {
  const busy = itemsOn(data, day).filter((i) => i.start && i.kind !== "scadenza" && !ignore.has(i.id))
    .map((i) => [toMinutes(i.start!), i.end ? toMinutes(i.end) : toMinutes(i.start!) + 60] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = from;
  for (const [a, b] of busy) {
    if (a - BUFFER > at) out.push([at, Math.min(a - BUFFER, to)]);
    at = Math.max(at, b + BUFFER);
  }
  if (to > at) out.push([at, to]);
  return out.filter(([a, b]) => b > a);
}

export function candidates(data: Data, day: string, mode: Mode, today = day): Candidate[] {
  const limit = addDays(day, MODES[mode].horizon);
  const goalPriority = (t: Row) => {
    const project = data.projects.find((p) => p.id === t.project_id);
    const goal = data.personal_goals.find((g) => g.id === (t.goal_id ?? project?.goal_id));
    return goal ? Number(goal.priority ?? 2) : 4;
  };
  const due = (t: Row) => String(t.due_date ?? "") || "9999-99-99";
  return data.tasks
    // già con un orario oggi o in futuro = deciso da te, non si tocca
    .filter((t) => !t.done && !(t.time && String(t.day) >= today))
    .filter((t) => String(t.day) <= day || due(t) <= limit)
    .filter((t) => mode !== "minimum" || t.priority === true || due(t) <= day)
    .map((t) => ({ id: t.id, title: String(t.title), minutes: t.estimate_min ? Number(t.estimate_min) : null, priority: t.priority === true, due: due(t), day: String(t.day), goalPriority: goalPriority(t) }))
    .sort((a, b) =>
      Number(b.due <= day) - Number(a.due <= day) || Number(b.priority) - Number(a.priority) ||
      a.due.localeCompare(b.due) || a.goalPriority - b.goalPriority || a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
}

export function plan(data: Data, day: string, mode: Mode, from: string, to: string, notBefore = 0, today = day): Plan {
  const list = candidates(data, day, mode, today);
  // le attività da ricollocare non occupano il proprio vecchio orario
  const free = freeSlots(data, day, Math.max(toMinutes(from), notBefore), toMinutes(to), new Set(list.map((c) => c.id)));
  const total = free.reduce((s, [a, b]) => s + b - a, 0);
  let budget = Math.floor(total * MODES[mode].fill);
  const slots: Slot[] = [], skipped: Plan["skipped"] = [];
  for (const c of list) {
    if (c.minutes === null) { skipped.push({ ...c, why: "manca la durata" }); continue; }
    if (slots.length >= MODES[mode].max || c.minutes > budget) { skipped.push({ ...c, why: "oltre il carico di questa modalità" }); continue; }
    const hit = free.find(([a, b]) => b - a >= c.minutes!);
    if (!hit) { skipped.push({ ...c, why: "nessuno spazio libero abbastanza lungo" }); continue; }
    slots.push({ ...c, start: toTime(hit[0]), end: toTime(hit[0] + c.minutes) });
    hit[0] += c.minutes + BUFFER;
    budget -= c.minutes;
  }
  return { slots: slots.sort((a, b) => a.start.localeCompare(b.start)), skipped, free: total };
}
