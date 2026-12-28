"use client";
import { useStore } from "@/lib/store";
import type { Failed } from "@/lib/sync";

const HIDDEN = new Set(["id", "user_id", "created_at", "updated_at"]);
const describe = (f: Failed) => {
  const values = "insert" in f ? f.insert : "patch" in f ? f.patch : "row" in f ? f.row : {};
  return Object.entries(values).filter(([k, v]) => !HIDDEN.has(k) && !k.endsWith("_id") && v !== "" && v !== null)
    .map(([k, v]) => `${k}: ${String(v)}`).join(" · ");
};

/** Modifiche che il server non ha accettato: restano qui finché non decidi. */
export function FailedChanges() {
  const { failed, retry, discard } = useStore();
  if (!failed.length) return null;
  return (
    <details className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
      <summary className="min-h-11 cursor-pointer content-center">{failed.length === 1 ? "1 modifica non salvata sul server" : `${failed.length} modifiche non salvate sul server`}</summary>
      <ul className="divide-y divide-line">
        {failed.map((f) => (
          <li key={f.key} className="flex flex-wrap items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="break-words">{"remove" in f ? "Eliminazione" : describe(f)}</p>
              <p className="text-xs break-words text-soft">{f.table} · {f.message}</p>
            </div>
            {f.reason !== "gone" && <button className="btn-ghost" onClick={() => retry(f.key)}>Riprova</button>}
            <button className="btn-ghost" onClick={() => confirm("Scartare questa modifica? Non si potrà recuperare.") && discard(f.key)}>Scarta</button>
          </li>
        ))}
      </ul>
    </details>
  );
}
