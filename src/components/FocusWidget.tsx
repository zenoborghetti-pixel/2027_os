"use client";
import Link from "next/link";
import { useState } from "react";
import { clock, useTimer } from "@/lib/timer";
import { Icon } from "./icons";
import { Ring } from "./ui";

export function FocusWidget() {
  const { run, left, paused, progress, start, toggle, update, finish } = useTimer();
  const [minutes, setMinutes] = useState(25);
  const running = run && !paused && left > 0;
  return (
    <div className="flex flex-col items-center gap-3">
      <Ring value={progress} size={152} stroke={9}>
        <p role="timer" className="text-4xl font-bold tabular-nums">{clock(run ? left : minutes * 60)}</p>
        <p className="mx-auto max-w-28 truncate text-xs text-soft">{!run ? "Focus" : left === 0 ? "Tempo finito" : paused ? "In pausa" : run.activity}</p>
      </Ring>
      {!run && (
        <div className="flex gap-1.5">
          {[10, 25, 50].map((m) => <button key={m} aria-pressed={minutes === m} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs transition ${minutes === m ? "border-accent bg-accent/25" : "border-line text-soft"}`} onClick={() => setMinutes(m)}>{m}′</button>)}
        </div>
      )}
      <div className="flex items-center gap-3">
        <button className="btn !size-12 !rounded-full !px-0" disabled={!!run?.saved}
          aria-label={running ? "Metti in pausa il timer" : "Avvia il timer"} onClick={() => (run ? toggle() : start("Sessione di focus", "", minutes))}>
          <Icon name={running ? "pause" : "play"} filled={!running} />
        </button>
        <button className="btn-ghost !size-12 !rounded-full !px-0" disabled={!run} aria-label="Azzera il timer" onClick={() => (run?.saved || confirm("Azzerare senza registrare?")) && update(null)}>
          <Icon name="reset" />
        </button>
        {run && !run.saved && <button className="btn-ghost" onClick={() => finish()}>Registra</button>}
      </div>
      <Link href="/focus" className="text-xs text-soft underline-offset-4 hover:underline">Start Now: scegli il primo passo →</Link>
    </div>
  );
}
