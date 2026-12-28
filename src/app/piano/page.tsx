"use client";
import { useState } from "react";
import { useCore } from "@/components/core";
import { Card, Empty, Page } from "@/components/ui";
import { toMinutes, toTime } from "@/lib/calendar";
import { parse, type Draft } from "@/lib/nl";
import { freeSlots, MODES, plan, type Mode } from "@/lib/planner";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, iso } from "@/lib/util";

export default function Planner() {
  const { data, save, missing } = useStore();
  const core = useCore();
  const ready = !missing.includes("calendar_events");
  const today = iso();
  const metric = data.daily_metrics.find((m) => m.day === today);
  const [day, setDay] = useState(today);
  const [mode, setMode] = useState<Mode>((metric?.mode as Mode) ?? "normal");
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const profile = data.profiles[0];
  const from = String(profile?.day_start || "08:00"), to = String(profile?.day_end || "22:00");
  const nowMinutes = () => { const n = new Date(); return Math.ceil((n.getHours() * 60 + n.getMinutes()) / 5) * 5; };
  const result = plan(data, day, mode, from, to, day === today ? nowMinutes() : 0, today);

  const pick = (m: Mode) => {
    setMode(m);
    if (day === today && (core || m !== "full")) save("daily_metrics", { ...(metric && { id: metric.id }), day: today, mode: m });
  };
  const apply = () => {
    if (!confirm(`Scrivere ${result.slots.length} orari nel calendario di ${fmtDay(day)}?`)) return;
    for (const s of result.slots) save("tasks", { id: s.id, day, time: s.start });
  };
  /** Propone un orario a chi ha la durata ma non l'ora, evitando le sovrapposizioni. */
  const propose = () => {
    const free = new Map<string, [number, number][]>();
    setDrafts(parse(text, today).map((d) => {
      if (d.time || !d.minutes) return d;
      const slots = free.get(d.day) ?? freeSlots(data, d.day, Math.max(toMinutes(from), d.day === today ? nowMinutes() : 0), toMinutes(to));
      free.set(d.day, slots);
      const hit = slots.find(([a, b]) => b - a >= d.minutes!);
      if (!hit) return d;
      const time = toTime(hit[0]);
      hit[0] += d.minutes + 10;
      return { ...d, time };
    }));
  };
  const change = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, n) => (n === i ? { ...d, ...patch } : d)));
  const confirmDrafts = () => {
    for (const d of drafts)
      save("tasks", { title: d.title, day: d.day, kind: d.kind, priority: false, done: false, subject_id: null, time: d.time || null, ...(ready && { estimate_min: d.minutes }) });
    setDrafts([]); setText("");
  };

  return (
    <Page title="Smart Planner" subtitle="Propone, non decide: nulla cambia finché non confermi.">
      <Card title="Scrivi cosa devi fare">
        <textarea className="input" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} aria-label="Richiesta in linguaggio naturale"
          placeholder="Domani devo studiare latino per un'ora, programmare AGEM per un'ora e andare in palestra." />
        <button className="btn mt-2" disabled={!text.trim()} onClick={propose}>Prepara</button>
        {drafts.map((d, i) => (
          <div key={i} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_auto_auto_6rem_auto]">
            <input className="input col-span-2 sm:col-span-1" aria-label="Titolo" value={d.title} maxLength={160} onChange={(e) => change(i, { title: e.target.value })} />
            <input className="input" type="date" aria-label="Giorno" value={d.day} onChange={(e) => e.target.value && change(i, { day: e.target.value })} />
            <input className="input" type="time" aria-label="Ora" value={d.time} onChange={(e) => change(i, { time: e.target.value })} />
            <input className="input" type="number" min={1} max={1440} aria-label="Durata in minuti" placeholder="min" value={d.minutes ?? ""} onChange={(e) => change(i, { minutes: e.target.value ? Math.min(1440, Math.max(1, Math.round(Number(e.target.value)))) : null })} />
            <button className="btn-ghost" onClick={() => setDrafts(drafts.filter((_, n) => n !== i))}>Togli</button>
          </div>
        ))}
        {drafts.length > 0 && <button className="btn mt-3" disabled={drafts.some((d) => !d.title.trim())} onClick={confirmDrafts}>Conferma e aggiungi ({drafts.length})</button>}
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(MODES) as Mode[]).map((m) => <button key={m} aria-pressed={mode === m} className={mode === m ? "btn" : "btn-ghost"} onClick={() => pick(m)}>{MODES[m].label}</button>)}
        <span className="flex-1" />
        <select className="input !w-auto" aria-label="Giorno da pianificare" value={day} onChange={(e) => setDay(e.target.value)}>
          {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={addDays(today, n)}>{n === 0 ? "Oggi" : fmtDay(addDays(today, n))}</option>)}
        </select>
      </div>
      <Card title={`Proposta per ${fmtDay(day)}`}>
        {!ready ? <p className="text-sm text-soft">Serve l&apos;aggiornamento del calendario nel database.</p> : (
          <>
            {!result.slots.length && <Empty>Niente da pianificare con questa modalità.</Empty>}
            {result.slots.map((s) => <p key={s.id} className="flex gap-3 py-1 text-sm"><span className="w-24 shrink-0 tabular-nums text-soft">{s.start}–{s.end}</span><span className="break-words">{s.title}</span></p>)}
            {result.slots.length > 0 && <button className="btn mt-2" onClick={apply}>Applica</button>}
            {result.skipped.length > 0 && (
              <details className="mt-3 text-sm text-soft"><summary className="min-h-9 cursor-pointer">{result.skipped.length} fuori dal piano</summary>
                {result.skipped.map((s) => <p key={s.id}>{s.title}: {s.why}</p>)}
              </details>
            )}
          </>
        )}
      </Card>
    </Page>
  );
}
