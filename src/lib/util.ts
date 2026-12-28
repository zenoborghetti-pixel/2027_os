import type { Row } from "./types";

/** Data locale (non UTC) in formato YYYY-MM-DD. */
export const iso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
/** 1 = lunedì … 7 = domenica */
export const weekday = (day: string) => new Date(`${day}T12:00:00`).getDay() || 7;
export const monday = (day: string) => addDays(day, 1 - weekday(day));
export const fmtDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });

export const sum = (rows: Row[], key = "minutes") => rows.reduce((a, r) => a + Number(r[key] ?? 0), 0);
export const inRange = (rows: Row[], from: string, to: string) =>
  rows.filter((r) => String(r.day) >= from && String(r.day) <= to);

export function average(grades: Row[]): number | null {
  const w = sum(grades, "weight");
  return w ? grades.reduce((a, g) => a + Number(g.value) * Number(g.weight), 0) / w : null;
}
/** Voto (peso 1) necessario per portare la media a `target`. */
export const neededGrade = (grades: Row[], target: number) =>
  target * (sum(grades, "weight") + 1) - grades.reduce((a, g) => a + Number(g.value) * Number(g.weight), 0);

export const round = (n: number) => Math.round(n * 100) / 100;
