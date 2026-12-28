"use client";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { Card, Empty, Page, Ring } from "@/components/ui";
import { clock, useTimer } from "@/lib/timer";
import { useStore } from "@/lib/store";
import { fmtDay } from "@/lib/util";

const STEPS = ["Apri il libro alla pagina giusta e leggi il primo paragrafo", "Apri il progetto e leggi l'ultima riga che hai scritto", "Scrivi a mano la prima frase della traduzione", "Metti le scarpe e il telefono in un'altra stanza"];
const STRATEGIES = ["Telefono in un'altra stanza, non solo capovolto.", "Impegnati per 5 minuti: poi sei libero di fermarti.", "Scrivi la distrazione e torna subito.", "Se sei stanco, prima 10 minuti di pausa senza schermo."];

export default function Focus() {
  const { data } = useStore();
  const { run, left, paused, progress, update, start: startRun, toggle, finish: finishRun } = useTimer();
  const [activity, setActivity] = useState("");
  const [step, setStep] = useState("");
  const [minutes, setMinutes] = useState(25);
  const [note, setNote] = useState("");
  const [result, setResult] = useState("");

  const start = (e: FormEvent) => {
    e.preventDefault();
    startRun(activity.trim(), step.trim(), minutes);
  };
  const finish = () => {
    finishRun(result);
    setResult(""); setActivity(""); setStep("");
  };

  return (
    <Page title="Focus & Discipline" subtitle="Non devi finire: devi iniziare.">
      {!run ? (
        <Card title="Start Now">
          <form onSubmit={start} className="space-y-3">
            <label className="block text-sm">1. Cosa non riesci a iniziare?
              <input className="input mt-1" value={activity} onChange={(e) => setActivity(e.target.value)} required pattern=".*\S.*" maxLength={160} placeholder="Versione di greco" />
            </label>
            <label className="block text-sm">2. Qual è il primo passo, piccolissimo?
              <input className="input mt-1" value={step} onChange={(e) => setStep(e.target.value)} required pattern=".*\S.*" maxLength={160} placeholder="Qualcosa che fai in 2 minuti" />
            </label>
            <div className="flex flex-wrap gap-2">
              {STEPS.map((s) => <button type="button" key={s} className="btn-ghost !min-h-8 text-left text-xs" onClick={() => setStep(s)}>{s}</button>)}
            </div>
            <div>
              <p className="mb-1 text-sm">3. Quanto?</p>
              <div className="flex flex-wrap items-center gap-2">
                {[5, 10, 25].map((m) => <button type="button" key={m} aria-pressed={minutes === m} className={minutes === m ? "btn" : "btn-ghost"} onClick={() => setMinutes(m)}>{m} min</button>)}
                <input className="input !w-24" type="number" min={1} max={240} required value={minutes || ""} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Minuti personalizzati" />
              </div>
            </div>
            <button className="btn w-full">▶ Inizia</button>
          </form>
        </Card>
      ) : (
        <Card className="text-center">
          <p className="text-soft">{run.activity}</p>
          <p className="my-1">Primo passo: <strong>{run.step}</strong></p>
          <div className="my-5 flex flex-col items-center gap-3">
            <Ring value={progress} size={232} stroke={10}>
              <p role="timer" className="text-5xl font-semibold tabular-nums">{clock(left)}</p>
              <p className="text-xs text-soft">{paused ? "In pausa" : "Focus"}</p>
            </Ring>
            {!run.saved && left > 0 && <button type="button" className="btn-ghost" onClick={toggle}><Icon name={paused ? "play" : "pause"} className="size-4" />{paused ? "Riprendi" : "Pausa"}</button>}
          </div>
          {run.saved && <p role="status" className="mb-3 text-accent">Tempo finito e sessione registrata. Ben fatto per aver iniziato.</p>}
          <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) update({ ...run, distractions: [...run.distractions, note.trim()] }); setNote(""); }}>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mi ha distratto…" aria-label="Distrazione" maxLength={120} />
            <button className="btn-ghost">Annota</button>
          </form>
          {run.distractions.length > 0 && <p className="mb-3 text-xs text-soft">{run.distractions.join(" · ")}</p>}
          <input className="input mb-3" value={result} onChange={(e) => setResult(e.target.value)} placeholder="4. Com'è andata? (facoltativo)" aria-label="Risultato" maxLength={300} />
          <div className="flex justify-center gap-2">
            <button className="btn" onClick={finish}>{run.saved ? "Salva esito" : "Registra sessione"}</button>
            <button className="btn-ghost" onClick={() => (run.saved || confirm("Annullare senza registrare?")) && update(null)}>{run.saved ? "Chiudi" : "Annulla"}</button>
          </div>
        </Card>
      )}
      <Card title="Diario della concentrazione">
        {!data.focus_sessions.length && <Empty>La prima sessione apparirà qui.</Empty>}
        {[...data.focus_sessions].reverse().slice(0, 10).map((s) => (
          <div key={s.id} className="border-b border-line py-2 last:border-0">
            <p className="text-sm">{String(s.minutes)} min · {String(s.activity)}</p>
            <p className="text-xs text-soft">{[fmtDay(String(s.day)), s.result, s.distractions && `Distrazioni: ${s.distractions}`].filter(Boolean).join(" · ")}</p>
          </div>
        ))}
      </Card>
      <Card title="Per le giornate difficili">
        <ul className="list-disc space-y-1 pl-5 text-sm text-soft">{STRATEGIES.map((s) => <li key={s}>{s}</li>)}</ul>
      </Card>
    </Page>
  );
}
