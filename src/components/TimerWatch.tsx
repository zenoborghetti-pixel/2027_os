"use client";
import Link from "next/link";
import { useEffect } from "react";
import { chime, useTimer } from "@/lib/timer";

/** Attivo su tutte le pagine: suona, registra e avvisa quando il tempo scade. */
export function TimerWatch() {
  const { run, left, expire, update } = useTimer();
  useEffect(() => {
    if (left === 0 && expire()) chime();
  });
  if (!run?.saved) return null;
  return (
    <div role="status" className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
      <p className="min-w-0 flex-1">Tempo finito: «{run.activity}» è stata registrata.</p>
      <Link href="/focus" className="btn-ghost">Aggiungi com&apos;è andata</Link>
      <button className="btn-ghost" onClick={() => update(null)}>Chiudi</button>
    </div>
  );
}
