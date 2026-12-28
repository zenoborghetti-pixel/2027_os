"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LifeScore } from "@/components/LifeScore";
import { Card, Page } from "@/components/ui";
import { axis, grid, tooltip } from "@/lib/chart";
import { continuity } from "@/lib/habits";
import { useStore } from "@/lib/store";
import type { Row } from "@/lib/types";
import { addDays, average, inRange, iso, monday, round, sum } from "@/lib/util";

type Point = Record<string, string | number | null>;
type ChartProps = { title: string; data: Point[]; series: [string, string][]; toggle?: boolean; unit?: string };
// Con `toggle` la legenda è fatta di pulsanti: ogni serie ha il proprio stato e non tocca le altre.
const Chart = ({ title, data, series, toggle, unit }: ChartProps) => {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  return (
    <Card title={title}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ left: -25 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tooltip} />
          {!toggle && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {series.map(([key, color]) => <Bar key={key} dataKey={key} fill={color} unit={unit} hide={hidden[key]} radius={[4, 4, 0, 0]} />)}
        </BarChart>
      </ResponsiveContainer>
      {toggle && (
        <div className="flex flex-wrap justify-center gap-2">
          {series.map(([key, color]) => (
            <button key={key} type="button" aria-pressed={!hidden[key]} onClick={() => setHidden((h) => ({ ...h, [key]: !h[key] }))}
              className={`flex min-h-11 items-center gap-2 px-3 text-xs ${hidden[key] ? "line-through opacity-50" : ""}`}>
              <span aria-hidden className="h-3 w-3 rounded-sm" style={{ background: color }} />
              <span style={{ color }}>{key}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
};

export default function Analytics() {
  const { data } = useStore();
  const [monthly, setMonthly] = useState(false);
  const today = iso();
  const periods = Array.from({ length: monthly ? 6 : 8 }, (_, i) => {
    const back = (monthly ? 5 : 7) - i;
    if (monthly) {
      const d = new Date(new Date().getFullYear(), new Date().getMonth() - back, 1);
      return { from: iso(d), to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)), label: d.toLocaleDateString("it-IT", { month: "short" }) };
    }
    const from = addDays(monday(today), -7 * back);
    return { from, to: addDays(from, 6), label: `${Number(from.slice(8))}/${Number(from.slice(5, 7))}` };
  });
  const per = (f: (r: (rows: Row[]) => Row[], from: string, to: string) => Record<string, number | null>): Point[] =>
    periods.map((p) => ({ label: p.label, ...f((rows) => inRange(rows, p.from, p.to), p.from, p.to) }));
  const avgOf = (rows: Row[], key: string, divide = 1) => {
    const v = rows.filter((r) => r[key] != null);
    return v.length ? round(sum(v, key) / v.length / divide) : null;
  };
  const habitTrend = per((_, from, to) => ({ "% completate": continuity(data.habits, data.habit_schedules, data.habit_completions, from, to, today).percent }));
  return (
    <Page title="Analytics" subtitle="Per capire cosa funziona, non per darti un voto.">
      <LifeScore />
      <div className="flex gap-2">
        <button className={monthly ? "btn-ghost" : "btn"} onClick={() => setMonthly(false)}>Settimane</button>
        <button className={monthly ? "btn" : "btn-ghost"} onClick={() => setMonthly(true)}>Mesi</button>
      </div>
      <Chart title="Distribuzione del tempo (minuti)" series={[["Studio", "#1677ff"], ["Codice", "#8b5cf6"], ["Fitness", "#14d8b0"], ["Focus", "#ff4d7d"]]}
        data={per((r) => ({ Studio: sum(r(data.study_sessions)), Codice: sum(r(data.development_sessions)), Fitness: sum(r(data.fitness_sessions).filter((f) => f.done === true)), Focus: sum(r(data.focus_sessions)) }))} />
      <p className="text-xs text-soft">Focus misura le sessioni col timer e può sovrapporsi a studio e codice.</p>
      <Chart title="Continuità abitudini" series={[["% completate", "#1677ff"]]} data={habitTrend} />
      <Chart title="Sonno e telefono (media ore al giorno)" toggle unit=" h" series={[["Sonno", "#258BFF"], ["Telefono", "#9a9a9a"]]}
        data={per((r) => ({ Sonno: avgOf(r(data.daily_metrics), "sleep_hours"), Telefono: avgOf(r(data.daily_metrics), "phone_minutes", 60) }))} />
      <Chart title="Media dei voti presi nel periodo" series={[["Media", "#1677ff"]]}
        data={per((r) => { const a = average(r(data.grades)); return { Media: a ? round(a) : null }; })} />
    </Page>
  );
}
