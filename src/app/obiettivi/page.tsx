"use client";
import { useState, type FormEvent } from "react";
import { NeedsMigration, useCore } from "@/components/core";
import { EntityList } from "@/components/EntityList";
import { Bar, Card, Empty, Page } from "@/components/ui";
import { C, LEVELS, STATUS } from "@/lib/collections";
import { areas, attention, goalProjects, goalTasks, progress } from "@/lib/goals";
import { useStore } from "@/lib/store";
import type { Row } from "@/lib/types";
import { fmtDay, iso } from "@/lib/util";

export default function Goals() {
  const { data } = useStore();
  const core = useCore();
  const [area, setArea] = useState("");
  const [open, setOpen] = useState("");
  const all = areas(data);
  const match = (g: Row) => !area || g.area === area;
  return (
    <Page title="My Goals — 2027" subtitle="Goal → Milestone → Progetto → Attività.">
      {!core && <NeedsMigration />}
      <div className="flex flex-wrap gap-2">
        {[{ key: "", name: "Tutte", hidden: false }, ...all.filter((a) => !a.hidden)].map((a) => (
          <button key={a.key} aria-pressed={area === a.key} className={area === a.key ? "btn" : "btn-ghost"} onClick={() => setArea(a.key)}>{a.name}</button>
        ))}
      </div>
      {LEVELS.map(([level, label]) => {
        const goals = data.personal_goals.filter((g) => (g.level ?? "main") === level && match(g));
        if (!goals.length) return null;
        return (
          <Card key={level} title={label}>
            {goals.sort((a, b) => Number(a.priority ?? 2) - Number(b.priority ?? 2)).map((g) => (
              <GoalRow key={g.id} goal={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? "" : g.id)} />
            ))}
          </Card>
        );
      })}
      <EntityList c={area ? { ...C.goals, fields: C.goals.fields.map((f) => (f.name === "area" ? { ...f, value: area } : f)) } : C.goals} filter={match} limit={20} />
      {core && <Areas />}
    </Page>
  );
}

function GoalRow({ goal, open, onToggle }: { goal: Row; open: boolean; onToggle: () => void }) {
  const { data, save } = useStore();
  const core = useCore();
  const p = progress(data, goal);
  const why = attention(data, goal, iso());
  const history = data.goal_checkins.filter((c) => c.goal_id === goal.id).sort((a, b) => String(b.day).localeCompare(String(a.day)));
  const projects = goalProjects(data, goal.id), tasks = goalTasks(data, goal.id);
  const principles = data.principle_links.filter((l) => l.goal_id === goal.id).map((l) => data.principles.find((x) => x.id === l.principle_id)?.title).filter(Boolean);
  const checkin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    save("goal_checkins", { goal_id: goal.id, day: iso(), percent: Number(f.get("percent")), note: String(f.get("note")).trim() });
    e.currentTarget.reset();
  };
  return (
    <div className="border-b border-line py-2 last:border-0">
      <button aria-expanded={open} onClick={onToggle} className="w-full cursor-pointer text-left">
        <span className="flex justify-between gap-2"><span className="font-medium break-words">{String(goal.title)}</span><span className="shrink-0 tabular-nums">{p.value === null ? "—" : `${Math.round(p.value * 100)}%`}</span></span>
        <span className="my-1 block"><Bar value={p.value ?? 0} label={`${goal.title}: ${p.source}`} /></span>
        <span className="text-xs text-soft">{STATUS.find((s) => s[0] === goal.status)?.[1]} · entro {fmtDay(String(goal.target_date))} · {p.source}{why && <span className="text-amber-300"> · {why}</span>}</span>
      </button>
      {open && core && (
        <div className="mt-3 space-y-3">
          {goal.description && <p className="text-sm">{String(goal.description)}</p>}
          {principles.length > 0 && <p className="text-xs text-soft">Principi: {principles.join(" · ")}</p>}
          <EntityList c={{ ...C.milestones, fields: C.milestones.fields.map((f) => (f.name === "goal_id" ? { ...f, value: goal.id } : f)) }} filter={(m) => m.goal_id === goal.id} />
          <p className="text-sm">Progetti: {projects.map((x) => String(x.name)).join(", ") || "nessuno"} · Attività: {tasks.filter((t) => t.done).length}/{tasks.length}</p>
          <form onSubmit={checkin} className="flex flex-wrap gap-2">
            <input className="input !w-28" name="percent" type="number" min={0} max={100} required placeholder="%" aria-label="Avanzamento percentuale" />
            <input className="input min-w-0 flex-1" name="note" maxLength={300} placeholder="Cosa è cambiato?" aria-label="Nota di avanzamento" />
            <button className="btn">Registra</button>
          </form>
          {!history.length ? <Empty>Nessun aggiornamento: l&apos;avanzamento è calcolato da milestone e attività.</Empty> : (
            <ul className="text-xs text-soft">{history.slice(0, 8).map((h) => <li key={h.id}>{fmtDay(String(h.day))}: {String(h.percent)}% {String(h.note ?? "")}</li>)}</ul>
          )}
        </div>
      )}
    </div>
  );
}

function Areas() {
  const { data, save } = useStore();
  const put = (key: string, id: string | undefined, name: string, hidden: boolean) => save("life_areas", { ...(id && { id }), key, name, hidden });
  return (
    <details className="card">
      <summary className="min-h-9 cursor-pointer text-sm font-semibold">Modifica categorie</summary>
      {areas(data).map((a) => (
        <div key={a.key} className="mt-2 flex gap-2">
          <input className="input" aria-label={`Nome categoria ${a.name}`} defaultValue={a.name} maxLength={60} onBlur={(e) => e.target.value.trim() && e.target.value !== a.name && put(a.key, a.id, e.target.value.trim(), a.hidden)} />
          <button className="btn-ghost" onClick={() => put(a.key, a.id, a.name, !a.hidden)}>{a.hidden ? "Mostra" : "Nascondi"}</button>
        </div>
      ))}
      <form className="mt-3 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name")).trim();
        if (name) save("life_areas", { key: crypto.randomUUID(), name, hidden: false });
        e.currentTarget.reset();
      }}>
        <input className="input" name="name" maxLength={60} placeholder="Nuova categoria" aria-label="Nuova categoria" />
        <button className="btn">Aggiungi</button>
      </form>
    </details>
  );
}
