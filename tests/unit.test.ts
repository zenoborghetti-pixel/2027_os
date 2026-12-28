import { describe, expect, it } from "vitest";
import { decrypt, encrypt, parseBackup } from "../src/lib/backup";
import { load, monthGrid, occursOn } from "../src/lib/calendar";
import { continuity } from "../src/lib/habits";
import { findRow, isRetriable, planSave } from "../src/lib/sync";
import { emptyData, type Row } from "../src/lib/types";
import { addDays, iso, monday, weekday } from "../src/lib/util";

const U = "u1";
let n = 0;
const id = () => `id${++n}`;

describe("planSave", () => {
  const old: Row = { id: "a", user_id: U, title: "x", done: false, created_at: "t" };
  it("invia solo i campi cambiati", () => {
    const plan = planSave("tasks", old, { id: "a", title: "y", done: false }, U, id)!;
    expect(plan.op).toMatchObject({ patch: { title: "y" }, match: { id: "a" } });
    expect("patch" in plan.op && plan.op.patch).toEqual({ title: "y" });
  });
  it("non invia nulla se non cambia nulla", () => expect(planSave("tasks", old, { id: "a", title: "x" }, U, id)).toBeNull());
  it("con vincolo naturale non manda id né campi vuoti", () => {
    const plan = planSave("daily_metrics", undefined, { day: "2027-01-04", journal: "", sleep_hours: 8, phone_minutes: null }, U, id)!;
    expect("insert" in plan.op && plan.op.insert).toEqual({ day: "2027-01-04", sleep_hours: 8, user_id: U });
  });
  it("ritrova la riga del giorno anche senza id", () => {
    const rows: Row[] = [{ id: "m", user_id: U, day: "2027-01-04" }];
    expect(findRow("daily_metrics", rows, { day: "2027-01-04" }, U)?.id).toBe("m");
  });
});

it("errori temporanei e definitivi", () => {
  for (const s of [0, 401, 408, 429, 500, 503]) expect(isRetriable(s)).toBe(true);
  for (const s of [400, 403, 404, 409]) expect(isRetriable(s)).toBe(false);
});

describe("continuità abitudini", () => {
  const habit: Row = { id: "h", days: "1234567", paused: false, created_at: "2027-01-04T12:00:00" };
  const done = (day: string): Row => ({ id: day, habit_id: "h", day });
  it("ignora i giorni prima della creazione e quelli non previsti", () => {
    const mondays: Row = { ...habit, days: "1" };
    const out = continuity([mondays], [], [done("2027-01-01"), done("2027-01-05")], "2027-01-01", "2027-01-10", "2027-01-10");
    expect(out).toMatchObject({ planned: 1, done: 0, percent: 0 });
  });
  it("cambiare frequenza non riscrive il passato", () => {
    const schedules: Row[] = [
      { id: "1", habit_id: "h", valid_from: "2027-01-04", days: "1234567", paused: false },
      { id: "2", habit_id: "h", valid_from: "2027-01-08", days: "1", paused: false },
    ];
    expect(continuity([{ ...habit, days: "1" }], schedules, [], "2027-01-04", "2027-01-10", "2027-01-10").planned).toBe(4);
  });
  it("senza occasioni non c'è percentuale", () => expect(continuity([], [], [], "2027-01-01", "2027-01-02", "2027-01-02").percent).toBeNull());
});

describe("backup", () => {
  const row = { id: "11111111-1111-4111-8111-111111111111", title: "t" };
  const file = (data: unknown) => JSON.stringify({ app: "personal-os-2027", version: 1, data });
  it("accetta un backup v3", () => expect(parseBackup(file({ tasks: [row] })).tasks).toHaveLength(1));
  it.each([["non json", "{"], ["altra app", "{}"], ["senza id", file({ tasks: [{ title: "x" }] })], ["oggetto annidato", file({ tasks: [{ ...row, x: {} }] })]])(
    "rifiuta: %s", (_, text) => expect(() => parseBackup(text)).toThrow("Backup non valido"));
  it("cifra e decifra", async () => {
    const sealed = await encrypt(file({ tasks: [row] }), "passphrase-lunga");
    expect(sealed).not.toContain('"title"');
    expect(parseBackup(await decrypt(sealed, "passphrase-lunga")).tasks).toHaveLength(1);
    await expect(decrypt(sealed, "sbagliata!")).rejects.toThrow("passphrase errata");
  });
});

describe("date", () => {
  it("attraversa l'ora legale senza saltare giorni", () => {
    expect(addDays("2027-03-27", 1)).toBe("2027-03-28");
    expect(addDays("2027-10-30", 2)).toBe("2027-11-01");
  });
  it("settimana da lunedì", () => {
    expect(weekday("2027-01-03")).toBe(7);
    expect(monday("2027-01-03")).toBe("2026-12-28");
  });
  it("data locale", () => expect(iso(new Date(2027, 0, 1, 0, 30))).toBe("2027-01-01"));
});

describe("calendario", () => {
  const event: Row = { id: "e", day: "2027-01-04", repeat: "weekly", repeat_interval: 2, repeat_days: null };
  it("settimanale ogni due settimane", () => {
    expect(["2027-01-04", "2027-01-11", "2027-01-18"].map((d) => occursOn(event, d))).toEqual([true, false, true]);
    expect(occursOn(event, "2026-12-21")).toBe(false);
  });
  it("più giorni e data di fine", () => {
    const e = { ...event, repeat_interval: 1, repeat_days: "135", repeat_until: "2027-01-08" };
    expect(["2027-01-06", "2027-01-07", "2027-01-08", "2027-01-11"].map((d) => occursOn(e, d))).toEqual([true, false, true, false]);
  });
  it("mensile il 31 salta i mesi corti; giornaliero attraversa l'ora legale", () => {
    expect(occursOn({ id: "m", day: "2027-01-31", repeat: "monthly" }, "2027-02-28")).toBe(false);
    expect(occursOn({ id: "m", day: "2027-01-31", repeat: "monthly" }, "2027-03-31")).toBe(true);
    expect(occursOn({ id: "d", day: "2027-03-27", repeat: "daily", repeat_interval: 2 }, "2027-03-29")).toBe(true);
  });
  it("tempo libero senza contare due volte le sovrapposizioni", () => {
    const data = emptyData();
    data.calendar_events = [
      { id: "1", day: "2027-01-04", title: "a", repeat: "none", start_time: "09:00", end_time: "11:00" },
      { id: "2", day: "2027-01-04", title: "b", repeat: "none", start_time: "10:00", end_time: "12:00" },
    ];
    data.tasks = [{ id: "t", day: "2027-01-04", title: "c", time: null, estimate_min: 700 }];
    expect(load(data, "2027-01-04")).toMatchObject({ busy: 180, free: 660, unplaced: 700, overloaded: true });
  });
  it("griglia del mese in settimane intere", () => {
    for (const d of ["2027-02-10", "2027-03-01", "2027-12-31"]) {
      const g = monthGrid(d);
      expect(g.length % 7).toBe(0);
      expect(g.filter((x) => x.slice(0, 7) === d.slice(0, 7)).length).toBeGreaterThanOrEqual(28);
      expect(g.length).toBeLessThanOrEqual(42);
    }
  });
});
