"use client";
import { EntityList } from "@/components/EntityList";
import { Card, Page, Stat } from "@/components/ui";
import { C } from "@/lib/collections";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, inRange, iso, monday, sum } from "@/lib/util";

export default function Fitness() {
  const { data, save } = useStore();
  const start = monday(iso());
  const month = inRange(data.fitness_sessions, addDays(iso(), -29), iso()).filter((f) => f.done === true);
  const active = month.filter((f) => f.kind !== "recupero");
  return (
    <Page title="Fitness" subtitle="Forza, resistenza, mobilità. Il recupero fa parte del programma.">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Allenamenti" value={active.length} hint="ultimi 30 giorni" />
        <Stat label="Tempo attivo" value={`${sum(active)}′`} hint="ultimi 30 giorni" />
        <Stat label="Recuperi" value={month.length - active.length} hint="ultimi 30 giorni" />
      </div>
      <Card title="Questa settimana">
        {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) => (
          <div key={day} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
            <span className="w-24 text-sm text-soft">{fmtDay(day)}</span>
            <div className="flex flex-1 flex-wrap gap-2">
              {data.fitness_sessions.filter((f) => f.day === day).map((f) => (
                <button key={f.id} aria-pressed={f.done === true} onClick={() => save("fitness_sessions", { id: f.id, done: !f.done })} className={f.done ? "btn" : "btn-ghost"}>
                  {f.time ? `${f.time} ` : ""}{String(f.kind)} {f.done ? "✓" : ""}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Card>
      <EntityList c={C.fitness} />
    </Page>
  );
}
