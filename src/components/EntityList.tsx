"use client";
import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import type { Collection, Field } from "@/lib/collections";
import type { Row, Value } from "@/lib/types";
import { areas } from "@/lib/goals";
import { Icon } from "./icons";
import { Card, Empty } from "./ui";

const initial = (f: Field): Value => (typeof f.value === "function" ? f.value() : f.value ?? (f.type === "bool" ? false : ""));

export function EntityForm({ fields, row, check, onSubmit, onCancel }: { fields: Field[]; row?: Row; check?: Collection["check"]; onSubmit: (v: Record<string, Value>) => void; onCancel: () => void }) {
  const [problem, setProblem] = useState("");
  const { data, missing } = useStore();
  const core = !missing.includes("milestones");
  fields = fields.filter((f) => !f.core || core);
  const [v, setV] = useState<Record<string, Value>>(() => Object.fromEntries(fields.map((f) => [f.name, row ? row[f.name] ?? "" : initial(f)])));
  const set = (name: string, value: Value) => setV((old) => ({ ...old, [name]: value }));
  const [start] = useState(v);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const why = check?.(v) ?? "";
    setProblem(why);
    if (why) return;
    // in modifica parte solo ciò che hai toccato: il resto può essere cambiato altrove nel frattempo
    const touched = row ? fields.filter((f) => v[f.name] !== start[f.name]) : fields;
    onSubmit(Object.fromEntries(touched.map((f) => {
      const x = v[f.name] ?? "";
      if (f.name === "priority" && f.type === "select") return [f.name, Number(x)];
      if (f.type === "number") return [f.name, x === "" ? null : Number(x)];
      if (["subject", "project", "goal", "milestone", "task", "time"].includes(f.type)) return [f.name, x || null];
      if (f.nullable && x === "") return [f.name, null];
      return [f.name, typeof x === "string" ? x.trim() : x];
    })));
  };
  return (
    <form onSubmit={submit} className="mb-3 grid gap-3 rounded-2xl border border-accent/25 bg-black/30 p-3 sm:grid-cols-2">
      {fields.map((f) => {
        const links: Partial<Record<Field["type"], Row[]>> = { subject: data.subjects, project: data.projects, goal: data.personal_goals, milestone: data.milestones, task: data.tasks };
        const linked = links[f.type];
        const value = String(v[f.name] ?? "");
        if (f.type === "bool")
          return (
            <label key={f.name} className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-accent" checked={v[f.name] === true} onChange={(e) => set(f.name, e.target.checked)} />
              {f.label}
            </label>
          );
        const common = { className: "input", "aria-label": f.label, value, required: f.required, onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) };
        return (
          <label key={f.name} className={`text-xs text-soft ${f.type === "area" ? "sm:col-span-2" : ""}`}>
            {f.label}
            <div className="mt-1 text-white">
              {f.type === "area" ? <textarea {...common} rows={3} maxLength={5000} />
                : f.type === "select" || f.type === "lifearea" || linked ? (
                  <select {...common}>
                    {linked && <option value="">{f.nullable ? "Nessuno" : linked.length ? "Scegli…" : "Prima aggiungine una"}</option>}
                    {linked ? linked.map((r) => <option key={r.id} value={r.id}>{String(r.name ?? r.title)}</option>) : (f.type === "lifearea" ? areas(data).map((a): [string, string] => [a.key, a.name]) : f.options!).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                ) : <input {...common} type={f.type} min={f.min} max={f.max} step={f.step ?? (f.type === "number" ? 1 : undefined)} maxLength={f.type === "text" ? f.max ?? 160 : undefined} pattern={f.type === "text" && f.required ? ".*\\S.*" : undefined} />}
            </div>
          </label>
        );
      })}
      {problem && <p role="alert" className="text-sm text-amber-300 sm:col-span-2">{problem}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn">Salva</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Annulla</button>
      </div>
    </form>
  );
}

export function EntityList({ c, filter, limit = 8 }: { c: Collection; filter?: (r: Row) => boolean; limit?: number }) {
  const { data, save, remove } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  let rows = filter ? data[c.table].filter(filter) : [...data[c.table]];
  if (c.sort) rows.sort((a, b) => String(a.day).localeCompare(String(b.day)) * (c.sort === "day" ? -1 : 1));
  // nelle liste in ordine di scadenza le voci chiuse vanno in fondo
  if (c.sort === "dayAsc") rows.sort((a, b) => Number(a.done) - Number(b.done));
  const total = rows.length;
  if (!all) rows = rows.slice(0, limit);
  const submit = (v: Record<string, Value>, id?: string) => {
    save(c.table, id ? { ...v, id } : v);
    setEditing(null);
  };
  return (
    <Card title={c.title} action={<button className="btn-ghost !min-h-9 text-accent" onClick={() => setEditing("new")}>+ {c.add}</button>}>
      {editing === "new" && <EntityForm fields={c.fields} check={c.check} onSubmit={(v) => submit(v)} onCancel={() => setEditing(null)} />}
      {total === 0 && editing !== "new" && <Empty>{c.empty}</Empty>}
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const [title, sub] = c.line(r, data);
          return (
            <li key={r.id} className="py-2">
              {editing === r.id ? <EntityForm fields={c.fields} check={c.check} row={r} onSubmit={(v) => submit(v, r.id)} onCancel={() => setEditing(null)} /> : (
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{title}</p>
                    <p className="line-clamp-2 text-xs text-soft">{sub}</p>
                  </div>
                  <button className="btn-icon" aria-label={`Modifica ${title}`} onClick={() => setEditing(r.id)}><Icon name="edit" className="size-4" /></button>
                  <button className="btn-icon" aria-label={`Elimina ${title}`} onClick={() => confirm([`Eliminare «${title}»?`, c.warn].filter(Boolean).join("\n")) && remove(c.table, r.id)}><Icon name="trash" className="size-4" /></button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {total > limit && <button className="btn-ghost mt-2" onClick={() => setAll(!all)}>{all ? "Mostra meno" : `Mostra tutte (${total})`}</button>}
    </Card>
  );
}
