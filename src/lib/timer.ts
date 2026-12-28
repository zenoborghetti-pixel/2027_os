"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useStore } from "./store";
import { iso } from "./util";

// L'orario di fine è salvato: il timer resta corretto anche se iOS sospende la pagina.
export type Run = { id: string; activity: string; step: string; minutes: number; start: number; end: number; distractions: string[]; pausedLeft?: number; saved?: boolean; taskId?: string };

const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  addEventListener("storage", f);
  return () => { listeners.delete(f); removeEventListener("storage", f); };
};

let audio: AudioContext | null = null;
/** Va chiamata dentro un tocco: iOS non fa suonare un contesto creato dopo. */
const unlockAudio = () => {
  try { audio ??= new AudioContext(); void audio.resume(); } catch { /* niente audio su questo dispositivo */ }
};
export function chime() {
  if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  [0, 0.25, 0.5].forEach((at) => {
    const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + at;
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(audio!.destination);
    o.start(t);
    o.stop(t + 0.2);
  });
}

/** Timer condiviso tra Dashboard, pagina Focus e avviso di fine. Uno per utente. */
export function useTimer() {
  const { save, userId } = useStore();
  const key = `pos:${userId}:timer`;
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key) ?? localStorage.getItem("pos:timer"), () => null);
  let run: Run | null = null;
  try { run = JSON.parse(raw ?? "null") as Run | null; } catch { run = null; }
  if (run && !run.id) run = { ...run, id: "00000000-0000-4000-8000-" + String(run.start).padStart(12, "0").slice(-12) };
  const [now, setNow] = useState(Date.now);
  const update = (r: Run | null) => {
    if (r) localStorage.setItem(key, JSON.stringify(r)); else localStorage.removeItem(key);
    localStorage.removeItem("pos:timer"); // chiave della v3, non separata per utente
    setNow(Date.now());
    listeners.forEach((f) => f());
  };
  const paused = run?.pausedLeft !== undefined;
  const ticking = !!run && !paused && !run.saved;
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [ticking]);

  const leftMs = run ? (run.saved ? 0 : run.pausedLeft ?? Math.max(0, run.end - now)) : 0;
  const left = Math.ceil(leftMs / 1000);
  /** Stesso id = una sola sessione, anche se salvata due volte. */
  const record = (r: Run, result: string) => {
    // conta solo il tempo effettivo, pause escluse
    const ms = r.minutes * 60_000 - (r.pausedLeft ?? Math.max(0, r.end - Date.now()));
    const worked = Math.max(1, Math.min(r.minutes, Math.round(ms / 60_000)));
    save("focus_sessions", {
      id: r.id, ...(r.saved ? {} : { day: iso(new Date(Math.min(r.end, Date.now()))), minutes: worked, activity: r.activity, first_step: r.step }),
      result: result.trim(), distractions: r.distractions.join("; "),
    });
  };
  return {
    run, left, paused,
    progress: run ? 1 - leftMs / (run.minutes * 60_000) : 0,
    update,
    start: (activity: string, step: string, minutes: number) => {
      unlockAudio();
      const t = Date.now();
      update({ id: crypto.randomUUID(), activity, step, minutes, start: t, end: t + minutes * 60_000, distractions: [] });
    },
    toggle: () => {
      if (!run) return;
      unlockAudio();
      if (run.pausedLeft !== undefined) {
        const { pausedLeft, ...rest } = run;
        update({ ...rest, end: Date.now() + pausedLeft });
      } else update({ ...run, pausedLeft: Math.max(0, run.end - Date.now()) });
    },
    /** Allo scadere: registra subito, lasciando aperto il timer per aggiungere l'esito. */
    expire: () => {
      if (!run || run.saved || run.pausedLeft !== undefined || Date.now() < run.end) return false;
      record(run, "");
      update({ ...run, saved: true });
      return true;
    },
    finish: (result = "") => {
      if (!run) return;
      record(run, result);
      update(null);
    },
  };
}
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
