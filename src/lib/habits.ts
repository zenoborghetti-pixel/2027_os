import type { Row } from "./types";
import { addDays, iso, weekday } from "./util";

export const bornOn = (habit: Row, fallback: string) => (habit.created_at ? iso(new Date(String(habit.created_at))) : fallback);

/** Frequenza valida in quel giorno; senza storico vale quella attuale. */
export function scheduleOn(habit: Row, schedules: Row[], day: string): { days: string; paused: boolean } {
  const mine = schedules.filter((s) => s.habit_id === habit.id).sort((a, b) => String(a.valid_from).localeCompare(String(b.valid_from)));
  const hit = [...mine].reverse().find((s) => String(s.valid_from) <= day) ?? mine[0] ?? habit;
  return { days: String(hit.days), paused: hit.paused === true };
}
export function isPlanned(habit: Row, schedules: Row[], day: string) {
  const s = scheduleOn(habit, schedules, day);
  return !s.paused && s.days.includes(String(weekday(day)));
}
/** Contano solo i completamenti dei giorni previsti, dalla creazione a oggi. */
export function continuity(habits: Row[], schedules: Row[], completions: Row[], from: string, to: string, today: string) {
  const done = new Set(completions.map((c) => `${c.habit_id}|${c.day}`));
  let planned = 0, kept = 0;
  for (const h of habits) {
    const born = bornOn(h, today);
    for (let day = from > born ? from : born; day <= to && day <= today; day = addDays(day, 1)) {
      if (!isPlanned(h, schedules, day)) continue;
      planned++;
      if (done.has(`${h.id}|${day}`)) kept++;
    }
  }
  return { planned, done: kept, percent: planned ? Math.round((kept / planned) * 100) : null };
}
