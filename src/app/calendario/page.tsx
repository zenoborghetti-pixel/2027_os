"use client";
import Link from "next/link";
import { useState } from "react";
import { EntityList } from "@/components/EntityList";
import { Card, Empty, Page } from "@/components/ui";
import { itemsOn, load, monthGrid, type Item } from "@/lib/calendar";
import { C } from "@/lib/collections";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, iso, monday } from "@/lib/util";

type View = "giorno" | "settimana" | "mese";
const COLOR: Record<Item["kind"], string> = { evento: "#1677ff", attività: "#8b5cf6", scadenza: "#f59e0b", verifica: "#ff4d7d", fitness: "#14d8b0" };
const hours = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}min` : ""}`);
const shiftMonth = (day: string, n: number) => {
  const d = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + n, 1);
  return iso(d);
};

function Agenda({ items }: { items: Item[] }) {
  if (!items.length) return <Empty>Niente in programma.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {items.map((i) => (
        <li key={i.key} className="flex min-h-11 items-center gap-3 py-2 text-sm">
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLOR[i.kind] }} />
          <span className="w-12 shrink-0 text-xs tabular-nums text-soft">{i.start ?? "—"}{i.end && <span className="block">{i.end}</span>}</span>
          <span className={`min-w-0 flex-1 break-words ${i.done ? "text-soft line-through" : ""}`}>{i.title}</span>
          {i.href === "/calendario" ? <span className="text-xs text-soft">{i.kind}</span> : <Link href={i.href} className="link">{i.kind}</Link>}
        </li>
      ))}
    </ul>
  );
}

export default function Calendar() {
  const { data, save, missing } = useStore();
  const today = iso();
  const [day, setDay] = useState(today);
  const [view, setView] = useState<View>("giorno");
  const ready = !missing.includes("calendar_events");
  const profile = data.profiles[0];
  const from = String(profile?.day_start || "08:00"), to = String(profile?.day_end || "22:00");
  const stats = load(data, day, from, to);
  const step = (n: number) => setDay(view === "giorno" ? addDays(day, n) : view === "settimana" ? addDays(day, 7 * n) : shiftMonth(day, n));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday(day), i));
  const title = view === "mese"
    ? new Date(`${day}T12:00:00`).toLocaleDateString("it-IT", { month: "long", year: "numeric" })
    : view === "settimana" ? `${fmtDay(week[0]!)} – ${fmtDay(week[6]!)}` : fmtDay(day);

  const dayButton = (d: string, compact: boolean) => {
    const items = itemsOn(data, d);
    return (
      <button key={d} onClick={() => setDay(d)} aria-pressed={d === day} aria-label={`${fmtDay(d)}, ${items.length} impegni`}
        className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-lg border p-1 ${compact ? "min-h-12 md:min-h-20" : "min-h-14"} ${d === day ? "border-accent bg-accent/20" : "border-line"} ${d.slice(0, 7) !== day.slice(0, 7) && view === "mese" ? "opacity-40" : ""}`}>
        <span className={`text-sm tabular-nums ${d === today ? "font-bold text-accent" : ""}`}>{Number(d.slice(8))}</span>
        <span className={`flex flex-wrap justify-center gap-0.5 ${compact ? "md:hidden" : ""}`}>
          {items.slice(0, 3).map((i) => <span key={i.key} className="size-1.5 rounded-full" style={{ background: COLOR[i.kind] }} />)}
        </span>
        {compact && items.slice(0, 2).map((i) => <span key={i.key} className="hidden w-full truncate text-left text-[11px] text-soft md:block">{i.title}</span>)}
      </button>
    );
  };

  return (
    <Page title="Calendario" subtitle="Eventi, attività, verifiche e allenamenti in un solo posto.">
      <div className="flex flex-wrap items-center gap-2">
        {(["giorno", "settimana", "mese"] as const).map((v) => (
          <button key={v} aria-pressed={view === v} className={`${view === v ? "btn" : "btn-ghost"} capitalize`} onClick={() => setView(v)}>{v}</button>
        ))}
        <span className="flex-1" />
        <div className="flex gap-2">
        <button className="btn-ghost !w-11 !px-0" aria-label="Precedente" onClick={() => step(-1)}>←</button>
        <button className="btn-ghost" onClick={() => setDay(today)}>Oggi</button>
        <button className="btn-ghost !w-11 !px-0" aria-label="Successivo" onClick={() => step(1)}>→</button>
        </div>
      </div>
      {!ready && (
        <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Eventi, durate e scadenze si attivano dopo l&apos;aggiornamento del database. Il resto del calendario funziona già.
        </p>
      )}
      <Card title={title}>
        {view === "settimana" && (
          <>
            <div className="mb-3 grid grid-cols-7 gap-1 md:hidden">{week.map((d) => dayButton(d, false))}</div>
            <div className="hidden grid-cols-7 gap-2 md:grid">
              {week.map((d) => (
                <div key={d} className="min-w-0">
                  <button onClick={() => { setDay(d); setView("giorno"); }} className={`link mb-2 w-full justify-center ${d === today ? "!text-accent" : ""}`}>{fmtDay(d)}</button>
                  {itemsOn(data, d).map((i) => (
                    <p key={i.key} className="mb-1 rounded-lg border border-line p-1.5 text-xs break-words" style={{ borderLeftColor: COLOR[i.kind], borderLeftWidth: 3 }}>
                      {i.start && <span className="block tabular-nums text-soft">{i.start}</span>}{i.title}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
        {view === "mese" && (
          <div className="mb-3 grid grid-cols-7 gap-1">
            {["L", "M", "M", "G", "V", "S", "D"].map((l, i) => <span key={i} className="text-center text-[11px] text-soft">{l}</span>)}
            {monthGrid(day).map((d) => dayButton(d, true))}
          </div>
        )}
        <div className={view === "settimana" ? "md:hidden" : ""}>
          {view !== "giorno" && <p className="mb-1 text-sm font-semibold capitalize">{fmtDay(day)}</p>}
          <Agenda items={itemsOn(data, day)} />
        </div>
      </Card>
      <Card title={`Tempo · ${fmtDay(day)}`}>
        <p className="text-sm">Occupato {hours(stats.busy)} · Libero {hours(stats.free)} <span className="text-soft">tra {from} e {to}</span></p>
        {stats.unplaced > 0 && <p className={`text-sm ${stats.overloaded ? "text-amber-300" : ""}`}>Attività senza orario: {hours(stats.unplaced)}{stats.overloaded && " — più del tempo libero: valuta di spostare qualcosa."}</p>}
        {stats.unknown > 0 && <p className="text-xs text-soft">{stats.unknown === 1 ? "1 impegno senza orario o durata non è conteggiato." : `${stats.unknown} impegni senza orario o durata non sono conteggiati.`}</p>}
        {ready && profile && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {([["day_start", "La giornata inizia", from], ["day_end", "e finisce", to]] as const).map(([field, label, value]) => (
              <label key={field} className="text-xs text-soft">{label}
                <input key={value} type="time" className="input mt-1 text-white" defaultValue={value}
                  onBlur={(e) => e.target.value && e.target.value !== e.target.defaultValue && save("profiles", { id: profile.id, [field]: e.target.value })} />
              </label>
            ))}
          </div>
        )}
      </Card>
      {ready && <EntityList key={`e${day}`} c={{ ...C.events, fields: C.events.fields.map((f) => (f.name === "day" ? { ...f, value: day } : f)) }} filter={(e) => String(e.day) === day || (e.repeat !== "none" && itemsOn(data, day).some((i) => i.id === e.id))} limit={20} />}
      <EntityList key={`t${day}`} c={{ ...C.dayTasks, fields: C.dayTasks.fields.filter((f) => ready || (f.name !== "estimate_min" && f.name !== "due_date")).map((f) => (f.name === "day" ? { ...f, value: day } : f)) }} filter={(t) => t.day === day} limit={20} />
    </Page>
  );
}
