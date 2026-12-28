"use client";
import { EntityList } from "@/components/EntityList";
import { Card, Empty, Page } from "@/components/ui";
import { C } from "@/lib/collections";
import { isPlanned } from "@/lib/habits";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, iso } from "@/lib/util";

const SUGGESTED = [["Preparare lo zaino per domani", "12345", true], ["30 minuti di programmazione", "1234567", false], ["Telefono fuori dalla camera la sera", "1234567", true]] as const;

export default function Habits() {
  const { data, save, remove } = useStore();
  const days = Array.from({ length: 14 }, (_, i) => addDays(iso(), i - 13));
  return (
    <Page title="Habits" subtitle="La continuità conta, la perfezione no. Tocca un giorno per correggerlo.">
      {!data.habits.length && (
        <button className="btn" onClick={() => SUGGESTED.forEach(([name, d, essential]) => save("habits", { name, days: d, essential, paused: false }))}>
          Inizia con 3 abitudini suggerite
        </button>
      )}
      <Card title="Ultimi 14 giorni">
        {!data.habits.length && <Empty>Lo storico apparirà qui.</Empty>}
        {data.habits.filter((h) => !h.paused).map((h) => (
          <div key={h.id} className="py-2">
            <p className="mb-1 text-sm">{String(h.name)}</p>
            <div className="grid grid-cols-7 gap-1 sm:grid-cols-14">
              {days.map((day) => {
                const done = data.habit_completions.find((c) => c.habit_id === h.id && c.day === day);
                const planned = isPlanned(h, data.habit_schedules, day);
                return (
                  <button key={day} aria-label={`${h.name}, ${fmtDay(day)}`} aria-pressed={!!done}
                    onClick={() => (done ? remove("habit_completions", done.id) : save("habit_completions", { habit_id: h.id, day }))}
                    className={`h-8 cursor-pointer rounded-md text-[10px] ${done ? "bg-accent shadow-[0_0_10px_rgb(22_119_255/.5)]" : planned ? "bg-white/10" : "bg-white/[0.03] text-soft"}`}>
                    {Number(day.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Card>
      <EntityList c={C.habits} limit={20} />
    </Page>
  );
}
