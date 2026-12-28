// Dati per l'AI e per il Weekly Coach. Diario, riflessioni e testi personali non vengono inviati.
import { itemsOn } from "./calendar";
import { areas, attention, progress } from "./goals";
import { continuity } from "./habits";
import { balance, parts, score } from "./score";
import type { Data } from "./types";
import { addDays, inRange, monday } from "./util";

export function weekStats(data: Data, week: string, today: string) {
  const end = addDays(week, 6), prev = addDays(week, -7);
  const habit = continuity(data.habits, data.habit_schedules, data.habit_completions, week, end, today);
  const tasks = inRange(data.tasks, week, end);
  return {
    settimana: week,
    attivita: { pianificate: tasks.length, completate: tasks.filter((t) => t.done).length, rimaste: tasks.filter((t) => !t.done && String(t.day) < today).map((t) => String(t.title)).slice(0, 15) },
    abitudini: { previste: habit.planned, rispettate: habit.done },
    minuti: balance(data, week, end),
    minutiSettimanaPrima: balance(data, prev, addDays(prev, 6)),
    obiettiviTrascurati: data.personal_goals.flatMap((g) => {
      const why = attention(data, g, today);
      return why ? [{ titolo: String(g.title), motivo: why }] : [];
    }),
  };
}

export function context(data: Data, today: string): string {
  const list = parts(data, today);
  const name = (key: unknown) => areas(data).find((a) => a.key === key)?.name ?? String(key);
  return JSON.stringify({
    oggi: today,
    calendario7giorni: Array.from({ length: 7 }, (_, i) => addDays(today, i)).flatMap((d) => itemsOn(data, d).map((i) => ({ giorno: d, ora: i.start, tipo: i.kind, titolo: i.title, fatto: i.done }))),
    attivitaAperte: data.tasks.filter((t) => !t.done).slice(-60).map((t) => ({ titolo: t.title, giorno: t.day, scadenza: t.due_date, priorita: t.priority, minuti: t.estimate_min })),
    progetti: data.projects.map((p) => ({ nome: p.name, stato: p.status, prossimo: p.next_step })),
    obiettivi: data.personal_goals.map((g) => {
      const p = progress(data, g);
      return { titolo: g.title, area: name(g.area), livello: g.level ?? "main", stato: g.status, scadenza: g.target_date, risultato: g.outcome, avanzamento: p.value === null ? null : Math.round(p.value * 100), fonte: p.source };
    }),
    principi: data.principles.map((p) => ({ titolo: p.title, descrizione: p.description, evidenza: p.highlighted })),
    abitudini: data.habits.filter((h) => !h.paused).map((h) => h.name),
    lifeScore: { valore: score(list), indicatori: list.map((p) => ({ nome: p.label, percento: p.value === null ? null : Math.round(p.value * 100), dettaglio: p.detail })) },
    ultimeSettimane: [0, 1, 2, 3].map((i) => weekStats(data, addDays(monday(today), -7 * i), today)),
  });
}
