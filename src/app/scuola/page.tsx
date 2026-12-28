"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EntityList } from "@/components/EntityList";
import { Card, Empty, Page, Stat } from "@/components/ui";
import { C } from "@/lib/collections";
import { axis, grid, tooltip } from "@/lib/chart";
import { useStore } from "@/lib/store";
import { addDays, average, fmtDay, inRange, iso, monday, neededGrade, round, sum } from "@/lib/util";

export default function School() {
  const { data } = useStore();
  const target = Number(data.profiles[0]?.grade_target ?? 8);
  const sorted = [...data.grades].sort((a, b) => String(a.day).localeCompare(String(b.day)));
  const trend = sorted.map((g, i) => ({ day: fmtDay(String(g.day)), voto: Number(g.value), media: round(average(sorted.slice(0, i + 1))!) }));
  const overall = average(data.grades);
  const bySubject = data.subjects.map((s) => {
    const a = average(data.grades.filter((g) => g.subject_id === s.id));
    return { materia: String(s.name), media: a ? round(a) : null };
  }).filter((s) => s.media !== null);
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const from = addDays(monday(iso()), -7 * (5 - i));
    return { label: `${Number(from.slice(8))}/${Number(from.slice(5, 7))}`, minuti: sum(inRange(data.study_sessions, from, addDays(from, 6))) };
  });
  return (
    <Page title="Academics" subtitle={`Obiettivo: media ${target}`}>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Media generale" value={overall ? overall.toFixed(2) : "—"} hint="pesata su tutti i voti" />
        <Stat label="Voti registrati" value={data.grades.length} />
      </div>
      <Card title="Per materia">
        {!data.subjects.length && <Empty>Aggiungi una materia qui sotto.</Empty>}
        {data.subjects.map((s) => {
          const grades = data.grades.filter((g) => g.subject_id === s.id);
          const avg = average(grades);
          const need = neededGrade(grades, Number(s.target));
          return (
            <div key={s.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0">
              <div>
                <p>{String(s.name)}</p>
                <p className="text-xs text-soft">
                  {!avg ? "Nessun voto" : avg >= Number(s.target) ? "Obiettivo raggiunto" : need <= 10 ? `Un ${need.toFixed(2)} ti porta a ${s.target}` : `Per arrivare a ${s.target} serve più di un voto`}
                </p>
              </div>
              <p className="text-lg font-semibold tabular-nums">{avg ? avg.toFixed(2) : "—"}</p>
            </div>
          );
        })}
      </Card>
      {trend.length > 1 && (
        <Card title="Andamento">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend} margin={{ left: -30, right: 8 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="day" {...axis} />
              <YAxis domain={[4, 10]} allowDataOverflow={false} {...axis} />
              <Tooltip {...tooltip} />
              <Line dataKey="voto" stroke="#7f8aa3" dot />
              <Line dataKey="media" stroke="#1677ff" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}
      {bySubject.length > 0 && (
        <Card title="Media per materia">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={bySubject} margin={{ left: -30 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="materia" {...axis} />
              <YAxis domain={[0, 10]} {...axis} />
              <Tooltip {...tooltip} />
              <ReferenceLine y={target} stroke="#14d8b0" strokeDasharray="4 4" />
              <Bar dataKey="media" fill="#1677ff" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-[11px] text-soft">La linea tratteggiata è il tuo obiettivo.</p>
        </Card>
      )}
      {data.study_sessions.length > 0 && (
        <Card title="Studio nelle ultime 6 settimane (minuti)">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weeks} margin={{ left: -25 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="label" {...axis} />
              <YAxis allowDecimals={false} {...axis} />
              <Tooltip {...tooltip} />
              <Bar dataKey="minuti" fill="#1677ff" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
      <EntityList c={C.exams} />
      <EntityList c={C.schoolTasks} filter={(t) => t.kind === "compito" || t.kind === "recupero"} />
      <EntityList c={C.grades} />
      <EntityList c={C.study} />
      <EntityList c={C.subjects} limit={20} />
    </Page>
  );
}
