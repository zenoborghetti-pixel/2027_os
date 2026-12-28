"use client";
import { useState, type FormEvent } from "react";
import { NeedsMigration, useCore } from "@/components/core";
import { Card, Empty, Page } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Row } from "@/lib/types";
import { fmtDay, iso } from "@/lib/util";

export default function Principles() {
  const { data, save } = useStore();
  const core = useCore();
  const [editing, setEditing] = useState("");
  const list = [...data.principles].sort((a, b) => Number(a.position) - Number(b.position));
  const move = (i: number, d: number) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    next.forEach((p, n) => p.position !== n && save("principles", { id: p.id, position: n }));
  };
  const reflect = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = String(new FormData(e.currentTarget).get("body")).trim();
    if (body) save("reflections", { day: iso(), body });
    e.currentTarget.reset();
  };
  if (!core) return <Page title="My Principles — 2027"><NeedsMigration /></Page>;
  return (
    <Page title="My Principles — 2027" subtitle="Come voglio vivere. Li scrivi e li cambi solo tu.">
      <Card title="I miei principi" action={<button className="btn-ghost !min-h-9" onClick={() => setEditing("new")}>+ Principio</button>}>
        {editing === "new" && <PrincipleForm position={list.length} done={() => setEditing("")} />}
        {!list.length && editing !== "new" && <Empty>Scrivi il primo principio per il 2027.</Empty>}
        {list.map((p, i) => editing === p.id ? <PrincipleForm key={p.id} row={p} position={i} done={() => setEditing("")} /> : (
          <Principle key={p.id} row={p} onEdit={() => setEditing(p.id)} up={i > 0 ? () => move(i, -1) : undefined} down={i < list.length - 1 ? () => move(i, 1) : undefined} />
        ))}
      </Card>
      <Card title="Riflessione">
        <form onSubmit={reflect} className="space-y-2">
          <textarea className="input" name="body" rows={3} maxLength={5000} aria-label="Nuova riflessione" placeholder="Come sto vivendo i miei principi?" />
          <button className="btn">Salva</button>
        </form>
        {[...data.reflections].reverse().slice(0, 10).map((r) => <p key={r.id} className="mt-3 text-sm whitespace-pre-wrap"><span className="block text-xs text-soft">{fmtDay(String(r.day))}</span>{String(r.body)}</p>)}
      </Card>
      <details className="card">
        <summary className="min-h-9 cursor-pointer text-sm font-semibold">Storico delle revisioni ({data.principle_revisions.length})</summary>
        {[...data.principle_revisions].reverse().map((r) => (
          <p key={r.id} className="mt-2 text-sm"><span className="block text-xs text-soft">{fmtDay(String(r.created_at).slice(0, 10))} · {String(r.action)}</span>{String(r.title)}{r.description && <span className="block text-soft">{String(r.description)}</span>}</p>
        ))}
      </details>
    </Page>
  );
}

function Principle({ row, onEdit, up, down }: { row: Row; onEdit: () => void; up?: () => void; down?: () => void }) {
  const { data, save, remove } = useStore();
  const links = data.principle_links.filter((l) => l.principle_id === row.id);
  const options = [
    ...data.personal_goals.filter((g) => g.status !== "cambiato").map((g) => [`goal_id:${g.id}`, `Obiettivo: ${g.title}`]),
    ...data.habits.map((h) => [`habit_id:${h.id}`, `Abitudine: ${h.name}`]),
    ...data.tasks.filter((t) => !t.done).map((t) => [`task_id:${t.id}`, `Attività: ${t.title}`]),
  ] as [string, string][];
  const keyOf = (l: Row) => (["goal_id", "habit_id", "task_id"] as const).filter((k) => l[k]).map((k) => `${k}:${l[k]}`)[0] ?? "";
  return (
    <div className="border-b border-line py-3 last:border-0">
      <p className="font-semibold break-words">{String(row.title)}</p>
      {row.description && <p className="text-sm text-soft whitespace-pre-wrap">{String(row.description)}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {links.map((l) => <button key={l.id} className="link" aria-label="Scollega" onClick={() => remove("principle_links", l.id)}>{options.find((o) => o[0] === keyOf(l))?.[1] ?? "Collegamento"} ✕</button>)}
        <select className="link !bg-surface max-w-48" aria-label={`Collega ${row.title}`} value="" onChange={(e) => {
          const [k, id] = e.target.value.split(":");
          if (k && id) save("principle_links", { principle_id: row.id, [k]: id });
        }}>
          <option value="">+ Collega…</option>
          {options.filter(([v]) => !links.some((l) => keyOf(l) === v)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="flex-1" />
        <button className="btn-ghost !min-h-9" aria-pressed={row.highlighted === true} onClick={() => save("principles", { id: row.id, highlighted: !row.highlighted })}>{row.highlighted ? "★ In evidenza" : "☆ Evidenzia"}</button>
        <button className="btn-ghost !min-h-9" aria-label="Sposta su" disabled={!up} onClick={up}>↑</button>
        <button className="btn-ghost !min-h-9" aria-label="Sposta giù" disabled={!down} onClick={down}>↓</button>
        <button className="btn-ghost !min-h-9" onClick={onEdit}>Modifica</button>
        <button className="btn-ghost !min-h-9" onClick={() => confirm(`Eliminare «${row.title}»? Resta nello storico.`) && remove("principles", row.id)}>Elimina</button>
      </div>
    </div>
  );
}

function PrincipleForm({ row, position, done }: { row?: Row; position: number; done: () => void }) {
  const { save } = useStore();
  return (
    <form className="mb-3 space-y-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const title = String(f.get("title")).trim();
      if (!title) return;
      save("principles", { ...(row ? { id: row.id } : { position, highlighted: false }), title, description: String(f.get("description")).trim() });
      done();
    }}>
      <input className="input" name="title" required maxLength={160} defaultValue={String(row?.title ?? "")} placeholder="Titolo" aria-label="Titolo del principio" />
      <textarea className="input" name="description" rows={3} maxLength={5000} defaultValue={String(row?.description ?? "")} placeholder="Descrizione" aria-label="Descrizione del principio" />
      <div className="flex gap-2"><button className="btn">Salva</button><button type="button" className="btn-ghost" onClick={done}>Annulla</button></div>
    </form>
  );
}
