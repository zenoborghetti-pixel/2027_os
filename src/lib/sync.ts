// Logica pura della sincronizzazione: nessun React, nessuna rete (testata in tests/).
import type { Row, Table, Value } from "./types";

export type Values = Record<string, Value>;
export type Op = { key: string; table: Table } & (
  | { insert: Values }
  | { patch: Values; match: Values }
  | { remove: string | Values } // stringa = id (formato della v3)
  | { row: Row } // formato della v3 ancora presente in coda
);
export type Failed = Op & { reason: "rejected" | "gone"; message: string; at: string };

// Vincoli unici naturali: due dispositivi offline non creano doppioni.
export const NATURAL: Partial<Record<Table, string[]>> = {
  profiles: ["user_id"],
  habit_completions: ["habit_id", "day"],
  daily_metrics: ["user_id", "day"],
  weekly_reviews: ["user_id", "week_start"],
  habit_schedules: ["habit_id", "valid_from"],
  life_areas: ["user_id", "key"],
  weekly_reports: ["user_id", "week_start"],
};
export const conflictOf = (t: Table) => (NATURAL[t] ?? ["id"]).join(",");
/** Come ritrovare una riga sul server. */
export const matchOf = (t: Table, row: Row): Values =>
  Object.fromEntries((NATURAL[t] ?? ["id"]).map((c) => [c, row[c] ?? null]));

const LOCAL_ONLY = new Set(["id", "user_id", "created_at", "updated_at"]);

export function findRow(table: Table, rows: Row[], values: Values, userId: string): Row | undefined {
  if (values.id) return rows.find((r) => r.id === values.id);
  const keys = NATURAL[table];
  if (!keys) return undefined;
  return rows.find((r) => keys.every((c) => r[c] === (c === "user_id" ? userId : values[c])));
}

/** Modifica: parte solo ciò che è cambiato. Riga nuova: inserimento. null = niente da fare. */
export function planSave(
  table: Table, old: Row | undefined, values: Values, userId: string, newId: () => string, now = new Date().toISOString(),
): { row: Row; op: Op } | null {
  if (old) {
    const patch = Object.fromEntries(Object.entries(values).filter(([k, v]) => !LOCAL_ONLY.has(k) && old[k] !== v));
    if (!Object.keys(patch).length) return null;
    return { row: { ...old, ...patch } as Row, op: { key: newId(), table, patch, match: matchOf(table, old) } };
  }
  const row = { ...values, id: (values.id as string | undefined) ?? newId(), user_id: userId, created_at: now } as Row;
  const natural = NATURAL[table];
  // con un vincolo naturale la riga può già esistere altrove: niente id e niente campi vuoti che la sovrascrivano
  const insert = Object.fromEntries(Object.entries(row).filter(([k, v]) =>
    k !== "created_at" && k !== "updated_at" && !(natural && (k === "id" || v === "" || v === null))));
  return { row, op: { key: newId(), table, insert } };
}

export const isRetriable = (status: number) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
export const isMissingTable = (code?: string) => code === "PGRST205" || code === "42P01";
