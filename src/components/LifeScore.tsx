"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, grid, tooltip } from "@/lib/chart";
import { areas, progress } from "@/lib/goals";
import { balance, parts, score } from "@/lib/score";
import { useStore } from "@/lib/store";
import { addDays, iso } from "@/lib/util";
import { Bar, Card, Ring } from "./ui";

export function LifeScore() {
  const { data } = useStore();
  const today = iso();
  const list = parts(data, today);
  const value = score(list);
  const trend = Array.from({ length: 8 }, (_, i) => {
    const end = addDays(today, -7 * (7 - i));
    return { label: `${Number(end.slice(8))}/${Number(end.slice(5, 7))}`, Indice: score(parts(data, end, false)) };
  });
  const time = balance(data, addDays(today, -27), today);
  const amount: Record<string, string> = { scuola: `${time.scuola} min`, tecnica: `${time.tecnica} min`, fisico: `${time.fisico} min`, sociale: `${time.sociale} momenti` };
  return (
    <>
      <Card title="Life Score · ultimi 28 giorni">
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <Ring value={(value ?? 0) / 100} size={112}><span className="text-3xl font-bold tabular-nums">{value ?? "—"}</span></Ring>
          <ul className="w-full space-y-2">
            {list.map((p) => (
              <li key={p.key} className="text-sm">
                <p className="flex justify-between gap-2"><span>{p.label}</span><span className="tabular-nums text-soft">{p.value === null ? "dati insufficienti" : `${Math.round(p.value * 100)}%`}</span></p>
                <Bar value={p.value ?? 0} label={p.label} />
                <p className="text-xs text-soft">{p.detail}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-3 text-xs text-soft">Media semplice degli indicatori con dati sufficienti (almeno 2). Il numero di attività completate non conta.</p>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={trend} margin={{ left: -25, right: 6, top: 8 }}>
            <CartesianGrid {...grid} /><XAxis dataKey="label" {...axis} /><YAxis domain={[0, 100]} {...axis} /><Tooltip {...tooltip} />
            <Line type="monotone" dataKey="Indice" stroke="#1677ff" strokeWidth={2.5} />
          </LineChart>
        </ResponsiveContainer>
        <p className="text-xs text-soft">La tendenza esclude il passo degli obiettivi, che è noto solo per oggi.</p>
      </Card>
      <Card title="Life Balance">
        {areas(data).filter((a) => !a.hidden).map((a) => {
          const goals = data.personal_goals.filter((g) => g.area === a.key && g.status === "attivo");
          const known = goals.flatMap((g) => { const p = progress(data, g).value; return p === null ? [] : [p]; });
          const avg = known.length ? known.reduce((x, y) => x + y, 0) / known.length : null;
          return (
            <div key={a.key} className="py-1.5 text-sm">
              <p className="flex justify-between gap-2"><span>{a.name}</span><span className="text-right text-soft">{[amount[a.key], `${goals.length} obiettivi`, avg !== null && `${Math.round(avg * 100)}%`].filter(Boolean).join(" · ")}</span></p>
              <Bar value={avg ?? 0} label={`${a.name}: avanzamento obiettivi`} />
            </div>
          );
        })}
      </Card>
    </>
  );
}
