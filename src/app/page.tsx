"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FocusWidget } from "@/components/FocusWidget";
import { Icon, type IconName } from "@/components/icons";
import { Bar, Card, Check, Empty, Ring } from "@/components/ui";
import { itemsOn } from "@/lib/calendar";
import { axis, grid, tooltip } from "@/lib/chart";
import { continuity, isPlanned } from "@/lib/habits";
import { useStore } from "@/lib/store";
import type { Row } from "@/lib/types";
import { addDays, average, fmtDay, inRange, iso, monday, sum } from "@/lib/util";

const COLORS = { blue: "#1677ff", violet: "#8b5cf6", teal: "#14d8b0", pink: "#ff4d7d" };
const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}min`);
const signed = (n: number, digits = 0) => `${n > 0 ? "↑ +" : n < 0 ? "↓ " : "= "}${n.toFixed(digits)}`;

export default function Dashboard() {
  const { data, save, remove } = useStore();
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [weeksBack, setWeeksBack] = useState(0);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const day = iso();
  const metric = data.daily_metrics.find((m) => m.day === day);
  const minimum = metric?.mode === "minimum";
  const name = data.profiles[0]?.display_name;
  const hour = new Date().getHours();

  // Nel Minimum Day restano solo priorità ed essenziali; il resto non si accumula.
  const todays = data.tasks.filter((t) => t.day === day);
  const tasks = minimum ? todays.filter((t) => t.priority) : todays;
  const overdue = data.tasks.filter((t) => String(t.day) < day && !t.done);
  const habits = data.habits.filter((h) => isPlanned(h, data.habit_schedules, day) && (!minimum || h.essential));
  const doneIds = new Set(data.habit_completions.filter((c) => c.day === day).map((c) => c.habit_id));
  const items = tasks.length + habits.length;
  const done = tasks.filter((t) => t.done).length + habits.filter((h) => doneIds.has(h.id)).length;

  // Settimana corrente e precedente
  const from = monday(day), to = addDays(from, 6);
  const week = (rows: Row[]) => inRange(rows, from, to);
  const lastWeek = (rows: Row[]) => inRange(rows, addDays(from, -7), addDays(to, -7));
  const study = sum(week(data.study_sessions)), code = sum(week(data.development_sessions));
  const codePrev = sum(lastWeek(data.development_sessions));
  const training = week(data.fitness_sessions).filter((f) => f.kind !== "recupero");
  const trained = training.filter((f) => f.done).length;
  const social = week(data.social_entries).length, socialPrev = lastWeek(data.social_entries).length;
  const avg = average(data.grades);
  const target = Number(data.profiles[0]?.grade_target ?? 8);
  const before = average(data.grades.filter((g) => String(g.day) < addDays(day, -30)));

  const areas: { href: string; label: string; icon: IconName; color: string; value: string; unit: string; delta?: string; progress: number; hint: string }[] = [
    { href: "/scuola", label: "Academics", icon: "school", color: COLORS.blue, value: avg ? avg.toFixed(2) : "—", unit: `/ ${target}`,
      delta: avg && before ? signed(avg - before, 2) : undefined, progress: avg ? avg / target : 0, hint: avg ? "media generale" : "nessun voto ancora" },
    { href: "/sviluppo", label: "Development", icon: "code", color: COLORS.violet, value: String(code), unit: "min",
      delta: codePrev ? signed(code - codePrev) : undefined, progress: code / Math.max(code, codePrev, 1), hint: codePrev ? `scorsa settimana ${codePrev} min` : "questa settimana" },
    { href: "/fitness", label: "Fitness", icon: "fitness", color: COLORS.teal, value: training.length ? String(trained) : "—", unit: training.length ? `/ ${training.length}` : "",
      progress: training.length ? trained / training.length : 0, hint: training.length ? "allenamenti svolti questa settimana" : "niente in programma questa settimana" },
    { href: "/personale", label: "Social", icon: "people", color: COLORS.pink, value: String(social), unit: social === 1 ? "momento" : "momenti",
      delta: socialPrev ? signed(social - socialPrev) : undefined, progress: social / Math.max(social, socialPrev, 1), hint: "annotati questa settimana" },
  ];

  const subject = (id: unknown) => String(data.subjects.find((s) => s.id === id)?.name ?? "");
  const at = (r: Row) => String(r.time ?? "");
  const upcoming = [
    ...data.exams.filter((e) => !e.done && String(e.day) >= day).map((e) => ({ id: e.id, day: String(e.day), time: at(e), title: `${subject(e.subject_id)} · ${e.kind}`, color: COLORS.blue, href: "/scuola" })),
    // le attività di oggi senza orario sono già tra gli obiettivi
    ...data.tasks.filter((t) => !t.done && (String(t.day) > day || (t.day === day && t.time))).map((t) => ({ id: t.id, day: String(t.day), time: at(t), title: String(t.title), color: COLORS.violet, href: t.kind === "compito" || t.kind === "recupero" ? "/scuola" : "/" })),
    ...data.fitness_sessions.filter((f) => !f.done && String(f.day) >= day).map((f) => ({ id: f.id, day: String(f.day), time: at(f), title: String(f.kind), color: COLORS.teal, href: "/fitness" })),
    // prossime due settimane di eventi, ripetizioni comprese
    ...Array.from({ length: 14 }, (_, i) => addDays(day, i)).flatMap((d) => itemsOn(data, d).filter((i) => i.kind === "evento")
      .map((i) => ({ id: i.key, day: d, time: i.start ?? "", title: i.title, color: COLORS.blue, href: "/calendario" }))),
  ].sort((a, b) => a.day.localeCompare(b.day) || (a.time || "99").localeCompare(b.time || "99")).slice(0, 5);

  const chartFrom = addDays(from, -7 * weeksBack), chartTo = addDays(chartFrom, 6);
  const inChart = (rows: Row[]) => inRange(rows, chartFrom, chartTo);
  const points = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(chartFrom, i);
    const on = (rows: Row[]) => (d > day ? null : sum(rows.filter((r) => r.day === d)));
    return { label: ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"][i]!, Studio: on(data.study_sessions), Codice: on(data.development_sessions) };
  });
  const habitWeek = continuity(data.habits, data.habit_schedules, data.habit_completions, chartFrom, chartTo, day);

  const goals = ([["tecnica", "Technical", COLORS.violet], ["scuola", "Academic", COLORS.blue], ["fisico", "Physical", COLORS.teal], ["sociale", "Social", COLORS.pink]] as const)
    .map(([area, label, color]) => {
      const mine = data.personal_goals.filter((g) => g.area === area && g.status !== "cambiato");
      return { label, color, total: mine.length, reached: mine.filter((g) => g.status === "raggiunto").length };
    });

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    save("tasks", { title: title.trim(), day, kind: "altro", priority: minimum, done: false, subject_id: null, time: time || null });
    setTitle(""); setTime("");
  };
  const rename = (e: FormEvent) => {
    e.preventDefault();
    if (editing?.title.trim()) save("tasks", { id: editing.id, title: editing.title.trim() });
    setEditing(null);
  };
  const toggleHabit = (id: string) => {
    const c = data.habit_completions.find((x) => x.habit_id === id && x.day === day);
    if (c) remove("habit_completions", c.id);
    else save("habit_completions", { habit_id: id, day });
  };
  const setMetric = (v: Record<string, string | number | null>) =>
    save("daily_metrics", { ...(metric && { id: metric.id }), day, ...v });

  return (
    <div className="space-y-4 md:space-y-5">
      <header className="hero hero-big flex min-h-32 flex-wrap items-end justify-between gap-4 py-5 md:py-9">
        <svg aria-hidden viewBox="0 0 24 24" className="hidden size-14 shrink-0 self-center fill-accent drop-shadow-[0_0_16px_rgb(22_119_255/.9)] sm:block"><path d="M12 0c1 7.500 4.500 11 12 12-7.500 1-11 4.500-12 12-1-7.500-4.500-11-12-12C7.500 11 11 7.500 12 0z" /></svg>
        <div className="mr-auto min-w-0">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{hour < 13 ? "Buongiorno" : hour < 18 ? "Buon pomeriggio" : "Buonasera"}{name ? `, ${name}` : ""}.</h1>
          <p className="mt-1 text-soft">Costruisci oggi la vita che vuoi domani.</p>
          <p className="mt-1 text-xs text-soft lg:hidden">{new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <figure className="hidden max-w-xs self-start rounded-xl border border-line bg-black/60 px-3 py-2 text-right text-sm italic text-soft backdrop-blur-md 2xl:block">
          <blockquote>«Disciplina è fare ciò che va fatto, anche quando non hai voglia.»</blockquote>
          <figcaption className="mt-1 not-italic">— 2027</figcaption>
        </figure>
        <div className="flex flex-wrap gap-2">
          <Link href="/focus" className="btn"><Icon name="play" filled className="size-4" />Start Now</Link>
          <button className={`btn-ghost ${minimum ? "!border-accent !bg-accent/20" : ""}`} aria-pressed={minimum} onClick={() => setMetric({ mode: minimum ? "normal" : "minimum" })}>
            {minimum ? "Minimum Day attivo · torna a Normal" : "Giornata difficile? Minimum Day"}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {areas.map((a) => (
          <Link key={a.href} href={a.href} className="card block !p-4 hover:-translate-y-0.5"
            style={{ borderColor: `${a.color}55`, background: `linear-gradient(150deg, ${a.color}2b, rgba(6,10,22,.85) 62%)`, transition: "transform .2s" }}>
            <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: a.color }}><Icon name={a.icon} className="size-6" /><span className="truncate text-white">{a.label}</span></p>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-2xl font-bold tabular-nums md:text-3xl">{a.value}</span>
              <span className="text-sm text-soft">{a.unit}</span>
              {a.delta && <span className={`ml-auto text-xs ${a.delta.startsWith("↓") ? "text-amber-300" : "text-emerald-400"}`}>{a.delta}</span>}
            </p>
            <div className="my-2"><Bar value={a.progress} color={a.color} label={`${a.label}: ${a.hint}`} /></div>
            <p className="line-clamp-2 text-[11px] text-soft">{a.hint}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-12">
        <Card title={minimum ? "Solo l'essenziale" : "Obiettivi di oggi"} icon="target" className="lg:col-span-2 xl:col-span-5"
          action={items > 0 ? <span className="rounded-lg bg-white/[0.07] px-2.5 py-1 text-xs tabular-nums">{done}/{items}</span> : undefined}>
          {items > 0 && <div className="mb-3"><Bar value={done / items} label={`${done} di ${items} completati oggi`} /></div>}
          <form onSubmit={addTask} className="mb-2 flex gap-2">
            <input className="input min-w-0 flex-1" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="Aggiungi un'attività…" aria-label="Nuova attività" />
            <input className="input !w-24 shrink-0 !px-1.5 text-sm" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Ora (facoltativa)" />
            <button className="btn !px-3" aria-label="Aggiungi"><Icon name="plus" /></button>
          </form>
          {!tasks.length && <Empty>{minimum ? "Scegli al massimo due cose con la stella." : "Niente in programma. Va bene anche così."}</Empty>}
          {(minimum ? todays : tasks).map((t) => editing?.id === t.id ? (
            <form key={t.id} onSubmit={rename} className="flex gap-2 py-1">
              <input autoFocus className="input" aria-label="Titolo attività" maxLength={160} value={editing.title} onChange={(e) => setEditing({ id: t.id, title: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} />
              <button className="btn">Salva</button>
            </form>
          ) : (
            <div key={t.id} className="flex items-center">
              <Check checked={t.done === true} label={t.time ? `${t.time} · ${t.title}` : String(t.title)} onToggle={() => save("tasks", { id: t.id, done: !t.done })} />
              <button className="btn-icon !w-9" aria-label="Priorità" aria-pressed={t.priority === true} onClick={() => save("tasks", { id: t.id, priority: !t.priority })}><Icon name="star" filled={t.priority === true} className="size-4" /></button>
              <button className="btn-icon !w-9" aria-label={`Modifica ${t.title}`} onClick={() => setEditing({ id: t.id, title: String(t.title) })}><Icon name="edit" className="size-4" /></button>
              <button className="btn-icon !w-9" aria-label={`Elimina ${t.title}`} onClick={() => confirm(`Eliminare «${t.title}»?`) && remove("tasks", t.id)}><Icon name="trash" className="size-4" /></button>
            </div>
          ))}
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <p className="text-xs font-semibold tracking-wide text-soft">ABITUDINI</p>
            <Link href="/abitudini" className="link">Gestisci →</Link>
          </div>
          {!habits.length && <p className="py-2 text-sm text-soft">Nessuna abitudine per oggi.</p>}
          {habits.map((h) => <div key={h.id} className="flex"><Check checked={doneIds.has(h.id)} label={String(h.name)} onToggle={() => toggleHabit(h.id)} /></div>)}
          {!minimum && overdue.length > 0 && (
            <details className="mt-2 text-sm text-soft">
              <summary className="min-h-9 cursor-pointer py-2">{overdue.length} rimaste dai giorni scorsi: decidi con calma</summary>
              {overdue.map((t) => (
                <div key={t.id} className="flex items-center gap-2 py-1">
                  <span className="min-w-0 flex-1 break-words">{String(t.title)}</span>
                  <button className="btn-ghost" onClick={() => save("tasks", { id: t.id, day })}>Oggi</button>
                  <button className="btn-ghost" onClick={() => confirm(`Eliminare definitivamente «${t.title}»?`) && remove("tasks", t.id)}>Lascia andare</button>
                </div>
              ))}
            </details>
          )}
        </Card>

        <Card title="Focus Timer" icon="focus" className="xl:col-span-4"><FocusWidget /></Card>

        <Card title="Prossimi impegni" icon="calendar" className="xl:col-span-3" action={<Link href="/calendario" className="link">Calendario →</Link>}>
          {!upcoming.length && <Empty>Niente in arrivo. Verifiche, compiti futuri e allenamenti compaiono qui.</Empty>}
          {upcoming.map((u) => (
            <Link key={u.id} href={u.href} className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm hover:bg-white/5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: u.color, boxShadow: `0 0 8px ${u.color}` }} />
              <span className="w-20 shrink-0 leading-tight">{u.time && <span className="block font-semibold tabular-nums">{u.time}</span>}<span className="block text-xs text-soft">{u.day === day ? "Oggi" : fmtDay(u.day)}</span></span>
              <span className="truncate capitalize">{u.title}</span>
            </Link>
          ))}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card title="Andamento settimanale" icon="chart" className="xl:col-span-7" action={<div className="flex flex-wrap items-center justify-end gap-2">
          <select className="link !bg-surface" aria-label="Settimana del grafico" value={weeksBack} onChange={(e) => setWeeksBack(Number(e.target.value))}>
            <option value={0}>Questa settimana</option><option value={1}>Settimana scorsa</option><option value={2}>Due settimane fa</option>
          </select>
          <Link href="/analisi" className="link">Analytics →</Link>
        </div>}>
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="min-w-0 flex-1">
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart data={points} margin={{ left: -28, right: 6, top: 6 }}>
                  <defs>
                    {([["studio", COLORS.blue], ["codice", COLORS.violet]] as const).map(([id, c]) => (
                      <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity={0.35} /><stop offset="1" stopColor={c} stopOpacity={0} /></linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid {...grid} />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis {...axis} allowDecimals={false} domain={[0, (max: number) => Math.max(60, max)]} />
                  <Tooltip {...tooltip} />
                  <Area type="monotone" dataKey="Studio" stroke={COLORS.blue} strokeWidth={2.5} fill="url(#studio)" dot={{ r: 3 }} />
                  <Area type="monotone" dataKey="Codice" stroke={COLORS.violet} strokeWidth={2.5} fill="url(#codice)" dot={{ r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
              <p className="text-[11px] text-soft">Minuti al giorno · <span style={{ color: COLORS.blue }}>● Studio</span> · <span style={{ color: COLORS.violet }}>● Codice</span></p>
            </div>
            <dl className="grid shrink-0 grid-cols-3 gap-3 sm:w-36 sm:grid-cols-1 sm:content-center">
              {([["Abitudini", habitWeek.percent === null ? "—" : `${habitWeek.percent}%`, "check", COLORS.teal], ["Studio totale", duration(sum(inChart(data.study_sessions))), "school", COLORS.blue], ["Codice", duration(sum(inChart(data.development_sessions))), "code", COLORS.violet]] as const).map(([label, value, icon, color]) => (
                <div key={label} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5">
                  <span style={{ color }}><Icon name={icon} className="size-6" /></span>
                  <div><dd className="font-bold tabular-nums">{value}</dd><dt className="text-[11px] text-soft">{label}</dt></div>
                </div>
              ))}
            </dl>
          </div>
        </Card>
        <Card title="Le tue quattro aree" icon="chart" className="xl:col-span-5" action={<Link href="/idee" className="link">Obiettivi →</Link>}>
          <div className="grid grid-cols-4 gap-1 py-2 xl:grid-cols-2 xl:gap-4 2xl:grid-cols-4">
            {goals.map((g) => (
              <div key={g.label} className="flex flex-col items-center gap-2">
                <Ring value={g.total ? g.reached / g.total : 0} color={g.color} size={72}>
                  <span className="text-sm font-bold tabular-nums">{g.total ? `${Math.round((g.reached / g.total) * 100)}%` : "—"}</span>
                </Ring>
                <p className="text-xs font-medium">{g.label}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-[11px] text-soft">Percentuale di obiettivi raggiunti</p>
        </Card>
      </div>

      <Card title="Sonno e telefono" icon="habits">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="text-xs text-soft">Ore di sonno
            <input className="input mt-1 text-white" type="number" min={0} max={16} step={0.25} key={`sleep_hours:${day}:${metric?.sleep_hours ?? ""}`} defaultValue={String(metric?.sleep_hours ?? "")}
              onBlur={(e) => e.target.value !== e.target.defaultValue && e.target.validity.valid && setMetric({ sleep_hours: e.target.value ? Number(e.target.value) : null })} />
          </label>
          <label className="text-xs text-soft">Telefono (minuti)
            <input className="input mt-1 text-white" type="number" min={0} max={1440} key={`phone_minutes:${day}:${metric?.phone_minutes ?? ""}`} defaultValue={String(metric?.phone_minutes ?? "")}
              onBlur={(e) => e.target.value !== e.target.defaultValue && e.target.validity.valid && setMetric({ phone_minutes: e.target.value ? Number(e.target.value) : null })} />
          </label>
          <label className="col-span-2 text-xs text-soft">Diario di oggi
            <textarea className="input mt-1 text-white" rows={1} key={`journal:${day}:${metric?.journal ?? ""}`} defaultValue={String(metric?.journal ?? "")}
              onBlur={(e) => e.target.value !== e.target.defaultValue && setMetric({ journal: e.target.value })} />
          </label>
        </div>
        <p className="mt-2 text-xs text-soft">Per 8 ore di sonno: autobus 06:40 → a letto entro le 21:30. Autobus 06:20 → entro le 21:10.</p>
      </Card>
    </div>
  );
}
