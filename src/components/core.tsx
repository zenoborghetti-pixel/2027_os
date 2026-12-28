"use client";
import Link from "next/link";
import { attention, progress, upcomingGoals } from "@/lib/goals";
import { useStore } from "@/lib/store";
import { iso } from "@/lib/util";
import { Bar, Card, Empty } from "./ui";

export const useCore = () => !useStore().missing.includes("milestones");
export const NeedsMigration = () => (
  <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Questa funzione si attiva dopo l&apos;aggiornamento del database (core_2027).</p>
);

export function GoalsSummary({ className = "" }: { className?: string }) {
  const { data } = useStore();
  const today = iso();
  const main = data.personal_goals.filter((g) => (!g.level || g.level === "main") && (g.status === "attivo" || g.status === "non_iniziato"))
    .sort((a, b) => Number(a.priority ?? 2) - Number(b.priority ?? 2) || String(a.target_date).localeCompare(String(b.target_date)));
  const warn = data.personal_goals.flatMap((g) => { const why = attention(data, g, today); return why ? [{ g, why }] : []; });
  const next = upcomingGoals(data, today);
  const reached = data.personal_goals.filter((g) => g.status === "raggiunto");
  return (
    <Card title="2027 — My Goals" icon="target" className={className} action={<Link href="/obiettivi" className="link">Apri →</Link>}>
      {!main.length && <Empty>Nessun obiettivo annuale attivo.</Empty>}
      {main.slice(0, 4).map((g) => {
        const p = progress(data, g);
        return (
          <div key={g.id} className="py-1.5">
            <p className="flex justify-between gap-2 text-sm"><span className="truncate">{String(g.title)}</span><span className="shrink-0 text-soft tabular-nums">{p.value === null ? "—" : `${Math.round(p.value * 100)}%`}</span></p>
            <Bar value={p.value ?? 0} label={`${g.title}: ${p.source}`} />
          </div>
        );
      })}
      {next.length > 0 && <p className="mt-2 text-xs text-soft">Prossimi: {next.map((n) => `${n.title} (${n.day.slice(8)}/${n.day.slice(5, 7)})`).join(" · ")}</p>}
      {warn.length > 0 && <p className="mt-1 text-xs text-amber-300">Da guardare: {warn.slice(0, 2).map((w) => `${w.g.title}, ${w.why}`).join(" · ")}</p>}
      {reached.length > 0 && <p className="mt-1 text-xs text-emerald-400">{reached.length} raggiunti: {reached.slice(-2).map((g) => String(g.title)).join(" · ")}</p>}
    </Card>
  );
}

export function PrincipleSummary({ className = "" }: { className?: string }) {
  const { data } = useStore();
  const marked = data.principles.filter((p) => p.highlighted);
  const pool = marked.length ? marked : data.principles;
  // uno al giorno, a rotazione
  const pick = pool[Math.floor(Date.parse(iso()) / 86_400_000) % Math.max(1, pool.length)];
  return (
    <Card title="My Principles — 2027" icon="idea" className={className} action={<Link href="/principi" className="link">Tutti →</Link>}>
      {!pick ? <Empty>Scrivi il tuo primo principio.</Empty> : (
        <>
          <p className="text-lg font-semibold tracking-tight">{String(pick.title)}</p>
          {pick.description && <p className="mt-1 line-clamp-4 text-sm text-soft">{String(pick.description)}</p>}
        </>
      )}
      <Link href="/assistente" className="btn-ghost mt-3">Chiedi all&apos;assistente AI</Link>
    </Card>
  );
}
