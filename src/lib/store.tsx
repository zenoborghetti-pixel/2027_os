"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { emptyData, TABLES, type Data, type Row, type Table, type Value } from "./types";
import { conflictOf, findRow, isMissingTable, isRetriable, matchOf, planSave, type Failed, type Op, type Values } from "./sync";
import { parseBackup } from "./backup";
import { bornOn } from "./habits";
import { iso } from "./util";

const CASCADE: Partial<Record<Table, [Table, string, "delete" | "unlink"][]>> = {
  habits: [["habit_completions", "habit_id", "delete"], ["habit_schedules", "habit_id", "delete"], ["principle_links", "habit_id", "delete"]],
  personal_goals: [["milestones", "goal_id", "delete"], ["goal_checkins", "goal_id", "delete"], ["principle_links", "goal_id", "delete"], ["personal_goals", "parent_id", "unlink"], ["projects", "goal_id", "unlink"], ["tasks", "goal_id", "unlink"], ["calendar_events", "goal_id", "unlink"]],
  milestones: [["projects", "milestone_id", "unlink"]],
  principles: [["principle_links", "principle_id", "delete"]],
  tasks: [["principle_links", "task_id", "delete"], ["calendar_events", "task_id", "unlink"]],
  subjects: [["grades", "subject_id", "delete"], ["exams", "subject_id", "delete"], ["tasks", "subject_id", "unlink"], ["study_sessions", "subject_id", "unlink"]],
  projects: [["development_sessions", "project_id", "unlink"], ["tasks", "project_id", "unlink"], ["calendar_events", "project_id", "unlink"]],
};

const read = <T,>(k: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? fallback; } catch { return fallback; }
};
const PULL_EVERY = 5 * 60_000, VISIBLE_AFTER = 30_000;

type Store = {
  userId: string;
  data: Data; ready: boolean; pending: number; online: boolean; error: string; notice: string;
  failed: Failed[];
  missing: Table[];
  save: (table: Table, values: Record<string, Value>) => string;
  remove: (table: Table, id: string) => void;
  restore: (json: string) => number;
  retry: (key: string) => void;
  discard: (key: string) => void;
  sync: () => Promise<void>;
  clearError: () => void;
  signOut: () => Promise<void>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore fuori da StoreProvider");
  return s;
};

export function StoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const dataKey = `pos:${userId}:data`, queueKey = `pos:${userId}:queue`, failedKey = `pos:${userId}:failed`, missingKey = `pos:${userId}:missing`;
  const [data, setData] = useState<Data>(() => ({ ...emptyData(), ...read<Partial<Data>>(dataKey, {}) }));
  const [ready, setReady] = useState(() => localStorage.getItem(dataKey) !== null);
  const [pending, setPending] = useState(() => read<Op[]>(queueKey, []).length);
  const [failed, setFailed] = useState<Failed[]>(() => read<Failed[]>(failedKey, []));
  const [missing, setMissing] = useState<Table[]>(() => read<Table[]>(missingKey, []));
  const [online, setOnline] = useState(() => navigator.onLine);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dataRef = useRef(data);
  const running = useRef<Promise<void> | null>(null);
  const wantPull = useRef(false);
  const lastPull = useRef(0);
  const version = useRef(0);

  const commit = useCallback((next: Data) => {
    dataRef.current = next;
    setData(next);
    try { localStorage.setItem(dataKey, JSON.stringify(next)); }
    catch { setError("Memoria del browser piena: la copia offline non è aggiornata."); }
  }, [dataKey]);

  /** false = la coda non è stata salvata: la modifica non va considerata fatta. */
  const setQueue = useCallback((q: Op[]) => {
    const text = JSON.stringify(q);
    try { localStorage.setItem(queueKey, text); }
    catch {
      try {
        localStorage.removeItem(dataKey); // la copia locale si può riscaricare, la coda no
        localStorage.setItem(queueKey, text);
      } catch { return false; }
    }
    setPending(q.length);
    return true;
  }, [queueKey, dataKey]);

  const writeFailed = useCallback((list: Failed[]) => {
    try { localStorage.setItem(failedKey, JSON.stringify(list)); }
    catch { setError("Memoria del browser piena: esporta un backup."); return false; }
    setFailed(list);
    return true;
  }, [failedKey]);

  /** Invia la coda in ordine. false = fermato da un errore temporaneo. */
  const flush = useCallback(async () => {
    for (let op = read<Op[]>(queueKey, [])[0]; op; op = read<Op[]>(queueKey, [])[0]) {
      const table = supabase!.from(op.table);
      const res = "patch" in op ? await table.update(op.patch).match(op.match).select("id")
        : "remove" in op ? await table.delete().match(typeof op.remove === "string" ? { id: op.remove } : op.remove)
        : await table.upsert("insert" in op ? op.insert : op.row, { onConflict: conflictOf(op.table) });
      const gone = "patch" in op && !res.error && !res.data?.length;
      if (res.error && isRetriable(res.status)) {
        setError("Sincronizzazione in attesa: riproverò. Le modifiche sono al sicuro su questo dispositivo.");
        return false;
      }
      if (res.error || gone) {
        const kept = writeFailed([...read<Failed[]>(failedKey, []), {
          ...op, at: new Date().toISOString(), reason: gone ? "gone" : "rejected",
          message: gone ? "La voce non esiste più sul server: la modifica non l'ha ricreata." : res.error!.message,
        }]);
        if (!kept) return false; // meglio ferma in coda che persa
        wantPull.current = true; // riallinea lo schermo al server
      }
      const done = op.key;
      setQueue(read<Op[]>(queueKey, []).filter((o) => o.key !== done));
    }
    return true;
  }, [queueKey, failedKey, setQueue, writeFailed]);

  const pull = useCallback(async () => {
    const startVersion = version.current;
    const next = emptyData();
    const absent: Table[] = [];
    const results = await Promise.all(TABLES.map(async (t) => {
      for (let from = 0; ; from += 1000) {
        const { data: rows, error: e } = await supabase!.from(t).select("*").order("created_at").order("id").range(from, from + 999);
        if (e) {
          if (!isMissingTable(e.code)) return e;
          absent.push(t);
          next[t] = dataRef.current[t];
          return null;
        }
        next[t].push(...(rows as Row[]));
        if (rows.length < 1000) return null;
      }
    }));
    const bad = results.find(Boolean);
    if (bad) return setError(`Impossibile scaricare i dati: ${bad.message}`);
    localStorage.setItem(missingKey, JSON.stringify(absent));
    setMissing(absent);
    lastPull.current = Date.now();
    // se nel frattempo è arrivata una modifica, il download è già vecchio
    if (version.current === startVersion && !read<Op[]>(queueKey, []).length) commit(next);
    else wantPull.current = true;
  }, [commit, queueKey, missingKey]);

  const run = useCallback(async () => {
    do {
      if (!supabase || !navigator.onLine || !(await flush())) return;
      if (wantPull.current) {
        wantPull.current = false;
        await pull();
      }
    } while (read<Op[]>(queueKey, []).length || wantPull.current);
  }, [flush, pull, queueKey]);

  const start = useCallback((withPull: boolean) => {
    if (withPull) wantPull.current = true;
    // il lock evita che due schede inviino la stessa coda insieme
    running.current ??= (navigator.locks ? navigator.locks.request(`pos:${userId}:sync`, run) : run())
      .then(() => {}, () => setError("Sincronizzazione non riuscita: riproverò."))
      .finally(() => {
        running.current = null;
        setReady(true);
      });
    return running.current;
  }, [run, userId]);
  const sync = useCallback(() => start(true), [start]);

  /** Mette in coda e applica in locale. */
  const push = useCallback((ops: Op[], next: Data) => {
    if (!ops.length) return true;
    if (!setQueue([...read<Op[]>(queueKey, []), ...ops])) {
      setError("Memoria del browser piena: la modifica NON è stata salvata. Esporta un backup e libera spazio.");
      return false;
    }
    version.current++;
    commit(next);
    void start(false);
    return true;
  }, [commit, queueKey, setQueue, start]);

  const save = useCallback((table: Table, values: Values) => {
    const next = { ...dataRef.current };
    const ops: Op[] = [];
    const apply = (t: Table, v: Values) => {
      const old = findRow(t, next[t], v, userId);
      const plan = planSave(t, old, v, userId, () => crypto.randomUUID());
      if (!plan) return old?.id ?? "";
      next[t] = old ? next[t].map((r) => (r.id === old.id ? plan.row : r)) : [...next[t], plan.row];
      ops.push(plan.op);
      return plan.row.id;
    };
    // cambiare giorni o sospendere non deve riscrivere lo storico
    const habit = table === "habits" ? findRow(table, next.habits, values, userId) : undefined;
    const changes = habit && (["days", "paused"] as const).some((k) => k in values && values[k] !== habit[k]);
    const id = apply(table, values);
    if (habit && changes) {
      const today = iso();
      if (!next.habit_schedules.some((s) => s.habit_id === habit.id))
        apply("habit_schedules", { habit_id: habit.id, valid_from: bornOn(habit, today), days: habit.days!, paused: habit.paused! });
      const now = next.habits.find((h) => h.id === habit.id)!;
      apply("habit_schedules", { habit_id: habit.id, valid_from: today, days: now.days!, paused: now.paused! });
    }
    if (ops.length && push(ops, next)) setNotice(`Salvato${navigator.onLine ? "" : " sul dispositivo"}`);
    return id;
  }, [push, userId]);

  const remove = useCallback((table: Table, id: string) => {
    const row = dataRef.current[table].find((r) => r.id === id);
    if (!row) return;
    const next = { ...dataRef.current, [table]: dataRef.current[table].filter((r) => r.id !== id) };
    for (const [child, fk, mode] of CASCADE[table] ?? [])
      next[child] = mode === "delete" ? next[child].filter((r) => r[fk] !== id) : next[child].map((r) => (r[fk] === id ? { ...r, [fk]: null } : r));
    if (push([{ key: crypto.randomUUID(), table, remove: matchOf(table, row) }], next)) setNotice("Eliminato");
  }, [push]);

  /** Unisce un backup: le righe con lo stesso id vengono sovrascritte, nulla viene cancellato. */
  const restore = useCallback((json: string) => {
    const incoming = parseBackup(json);
    const next = { ...dataRef.current };
    const ops: Op[] = [];
    for (const t of TABLES) {
      if (t === "principle_revisions") continue; // lo storico lo scrive solo il database
      const keyOf = (r: Row) => Object.values(matchOf(t, r)).join("|");
      const merged = new Map(next[t].map((r) => [keyOf(r), r]));
      for (const raw of incoming[t] ?? []) {
        const row = { ...raw, user_id: userId };
        merged.set(keyOf(row), row);
        ops.push({ key: crypto.randomUUID(), table: t, row });
      }
      next[t] = [...merged.values()];
    }
    if (!push(ops, next)) throw new Error("Memoria piena: ripristino non eseguito.");
    return ops.length;
  }, [push, userId]);

  const discard = useCallback((key: string) => writeFailed(read<Failed[]>(failedKey, []).filter((f) => f.key !== key)), [failedKey, writeFailed]);
  const retry = useCallback((key: string) => {
    const list = read<Failed[]>(failedKey, []);
    const hit = list.find((f) => f.key === key);
    if (!hit || !setQueue([...read<Op[]>(queueKey, []), hit])) return;
    writeFailed(list.filter((f) => f.key !== key));
    version.current++;
    void start(true);
  }, [failedKey, queueKey, setQueue, start, writeFailed]);

  const signOut = useCallback(async () => {
    await sync();
    const unsent = read<Op[]>(queueKey, []).length + read<Failed[]>(failedKey, []).length;
    if (unsent && !confirm("Ci sono modifiche non salvate sul server. Uscendo le perderai. Continuare?")) return;
    for (const k of [dataKey, queueKey, failedKey, missingKey, `pos:${userId}:timer`, "pos:timer", "pos:lastUser"]) localStorage.removeItem(k);
    await supabase?.auth.signOut({ scope: "local" });
    location.assign("/");
  }, [dataKey, queueKey, failedKey, missingKey, sync, userId]);

  useEffect(() => {
    const reconnect = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) { setError(""); void start(true); }
    };
    const offline = () => setOnline(false);
    const visible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void start(Date.now() - lastPull.current > VISIBLE_AFTER);
    };
    const tick = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const stale = Date.now() - lastPull.current > PULL_EVERY;
      if (stale || read<Op[]>(queueKey, []).length) void start(stale);
    };
    // un'altra scheda ha scritto: ripartiamo dai suoi dati
    const storage = (e: StorageEvent) => {
      if (e.key === dataKey && e.newValue) {
        const next = { ...emptyData(), ...read<Partial<Data>>(dataKey, {}) };
        dataRef.current = next;
        setData(next);
        version.current++;
      }
      if (e.key === queueKey) setPending(read<Op[]>(queueKey, []).length);
      if (e.key === failedKey) setFailed(read<Failed[]>(failedKey, []));
    };
    if (navigator.onLine) void start(true); else setReady(true);
    addEventListener("online", reconnect);
    addEventListener("offline", offline);
    addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visible);
    const timer = setInterval(tick, 60_000);
    return () => {
      removeEventListener("online", reconnect);
      removeEventListener("offline", offline);
      removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visible);
      clearInterval(timer);
    };
  }, [start, dataKey, queueKey, failedKey]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <Ctx.Provider value={{ userId, data, ready, pending, online, error, notice, failed, missing, save, remove, restore, retry, discard, sync, signOut, clearError: () => setError("") }}>
      {children}
    </Ctx.Provider>
  );
}
