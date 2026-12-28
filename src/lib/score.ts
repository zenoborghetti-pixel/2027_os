// Life Score: media di indicatori documentati, mai il numero di attività spuntate.
import { elapsed, progress } from "./goals";
import { continuity } from "./habits";
import type { Data } from "./types";
import { addDays, average, inRange, sum } from "./util";

export const SLEEP_TARGET = 8;
export type Part = { key: string; label: string; value: number | null; detail: string };

/** Finestra di 28 giorni che termina in `end`. Un indicatore senza abbastanza dati vale null. */
export function parts(data: Data, end: string, withGoals = true): Part[] {
  const from = addDays(end, -27);
  const habits = continuity(data.habits, data.habit_schedules, data.habit_completions, from, end, end);
  const training = inRange(data.fitness_sessions, from, end).filter((f) => f.kind !== "recupero");
  const trained = training.filter((f) => f.done).length;
  const nights = inRange(data.daily_metrics, from, end).filter((m) => m.sleep_hours != null);
  const slept = nights.filter((m) => Number(m.sleep_hours) >= SLEEP_TARGET).length;
  const grades = inRange(data.grades, addDays(end, -179), end);
  const target = Number(data.profiles[0]?.grade_target ?? 8);
  const avg = average(grades);
  const out: Part[] = [
    { key: "habits", label: "Costanza abitudini", value: habits.planned >= 7 ? habits.done / habits.planned : null, detail: `${habits.done}/${habits.planned} previste rispettate (min. 7)` },
    { key: "training", label: "Allenamenti", value: training.length >= 2 ? trained / training.length : null, detail: `${trained}/${training.length} pianificati svolti (min. 2)` },
    { key: "sleep", label: "Sonno", value: nights.length >= 7 ? slept / nights.length : null, detail: `${slept}/${nights.length} notti da almeno ${SLEEP_TARGET} ore (min. 7 registrate)` },
    { key: "school", label: "Scuola", value: grades.length >= 3 && avg ? Math.min(1, avg / target) : null, detail: avg ? `media ${avg.toFixed(2)} su obiettivo ${target}, ${grades.length} voti (min. 3)` : "nessun voto" },
  ];
  if (withGoals) {
    const paced = data.personal_goals.filter((g) => g.status === "attivo" && (!g.level || g.level === "main"))
      .map((g) => ({ p: progress(data, g).value, t: elapsed(g, end) }))
      .filter((x): x is { p: number; t: number } => x.p !== null && x.t >= 0.05);
    out.push({ key: "goals", label: "Passo degli obiettivi", value: paced.length ? paced.reduce((s, x) => s + Math.min(1, x.p / x.t), 0) / paced.length : null, detail: `avanzamento rispetto al tempo trascorso, ${paced.length} obiettivi` });
  }
  return out;
}
export function score(list: Part[]): number | null {
  const v = list.flatMap((p) => (p.value === null ? [] : [p.value]));
  return v.length >= 2 ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) : null;
}
/** Tempo registrato per area (minuti). Le relazioni si contano in momenti, non in minuti. */
export function balance(data: Data, from: string, to: string) {
  return {
    scuola: sum(inRange(data.study_sessions, from, to)),
    tecnica: sum(inRange(data.development_sessions, from, to)),
    fisico: sum(inRange(data.fitness_sessions, from, to).filter((f) => f.done === true)),
    sociale: inRange(data.social_entries, from, to).length,
  };
}
