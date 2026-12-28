import { describe, expect, it } from "vitest";
import { parse } from "../src/lib/nl";
import { plan, freeSlots } from "../src/lib/planner";
import { progress } from "../src/lib/goals";
import { parts, score } from "../src/lib/score";
import { context } from "../src/lib/coach";
import { emptyData, type Row } from "../src/lib/types";

const day = "2027-01-04"; // lunedì
const task = (id: string, over: Partial<Row> = {}) => ({ id, title: id, day, done: false, priority: false, time: null, estimate_min: 60, ...over }) as Row;

describe("linguaggio naturale", () => {
  it("l'esempio della richiesta", () => {
    const r = parse("Domani devo studiare latino per un'ora, programmare AGEM per un’ora e andare in palestra.", day);
    expect(r.map((x) => [x.title, x.day, x.minutes, x.kind])).toEqual([
      ["Studiare latino", "2027-01-05", 60, "studio"], ["Programmare AGEM", "2027-01-05", 60, "coding"], ["Andare in palestra", "2027-01-05", null, "fitness"]]);
  });
  it("orari, giorni, durate e « e » dentro un titolo", () => {
    expect(parse("venerdì alle 15:30 ripassare italiano e latino 1 ora e mezza", day)[0]).toMatchObject({ day: "2027-01-08", time: "15:30", minutes: 90, title: "Ripassare italiano e latino" });
    expect(parse("il 3 gennaio correre 30 minuti", day)[0]).toMatchObject({ day: "2028-01-03", minutes: 30 });
    expect(parse("mezz'ora di lettura", day)[0]).toMatchObject({ minutes: 30, day });
  });
});

describe("planner", () => {
  const data = () => ({ ...emptyData(), calendar_events: [{ id: "e", title: "scuola", day, start_time: "08:00", end_time: "13:00", repeat: "none" }] as Row[] });
  it("non si sovrappone e ordina per scadenza e priorità", () => {
    const d = data();
    d.tasks = [task("b"), task("urgente", { due_date: day }), task("p", { priority: true }), task("senza", { estimate_min: null })];
    const r = plan(d, day, "normal", "08:00", "22:00");
    expect(r.slots.map((s) => s.id)).toEqual(["urgente", "p", "b"]);
    expect(r.slots[0]!.start).toBe("13:10");
    for (let i = 1; i < r.slots.length; i++) expect(r.slots[i]!.start >= r.slots[i - 1]!.end).toBe(true);
    expect(r.skipped).toMatchObject([{ id: "senza", why: "manca la durata" }]);
  });
  it("pianificando domani non sposta ciò che ha un orario oggi", () => {
    const d = data();
    d.tasks = [task("oggi", { time: "18:00" })];
    expect(plan(d, "2027-01-05", "normal", "08:00", "22:00", 0, day).slots).toEqual([]);
  });
  it("Minimum tiene solo priorità e scadenze; chi ha già un orario non si tocca", () => {
    const d = data();
    d.tasks = [task("b"), task("p", { priority: true }), task("fisso", { priority: true, time: "18:00" })];
    expect(plan(d, day, "minimum", "08:00", "22:00").slots.map((s) => s.id)).toEqual(["p"]);
    expect(freeSlots(d, day, 480, 1320).some(([a, b]) => a < 1140 && b > 1080)).toBe(false);
  });
});

describe("progressi", () => {
  const goal = { id: "g", title: "g", status: "attivo", target_date: "2027-12-31" } as unknown as Row;
  it("senza dati è null; le milestone contano; il check-in prevale", () => {
    const d = { ...emptyData(), personal_goals: [goal] };
    expect(progress(d, goal).value).toBeNull();
    d.milestones = [{ id: "1", goal_id: "g", done: true }, { id: "2", goal_id: "g", done: false }] as Row[];
    expect(progress(d, goal).value).toBe(0.5);
    d.goal_checkins = [{ id: "c", goal_id: "g", day, percent: 20 }] as Row[];
    expect(progress(d, goal).value).toBe(0.2);
  });
  it("Life Score: niente punteggio dal solo numero di attività", () => {
    const d = emptyData();
    d.tasks = Array.from({ length: 50 }, (_, i) => task(String(i), { done: true }));
    expect(score(parts(d, day))).toBeNull();
  });
  it("il contesto AI non contiene diario né riflessioni", () => {
    const d = emptyData();
    d.daily_metrics = [{ id: "m", day, journal: "SEGRETO" }] as Row[];
    d.reflections = [{ id: "r", day, body: "SEGRETO" }] as Row[];
    d.social_entries = [{ id: "s", day, title: "SEGRETO", body: "SEGRETO" }] as Row[];
    expect(context(d, day)).not.toContain("SEGRETO");
  });
});
