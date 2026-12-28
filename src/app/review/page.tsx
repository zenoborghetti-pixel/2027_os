"use client";
import { useState, type FormEvent } from "react";
import { Card, Page } from "@/components/ui";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, inRange, iso, monday, sum } from "@/lib/util";

const QUESTIONS = [
  ["done_text", "Cosa ho realizzato?"], ["learned", "Cosa ho imparato?"], ["focus_lost", "Dove ho perso concentrazione?"],
  ["postponed", "Cosa ho rimandato?"], ["relations", "Come sono andate le relazioni?"], ["important_people", "Ho dedicato tempo alle persone importanti?"],
  ["improve", "Cosa devo migliorare?"], ["priority_1", "Priorità 1 della prossima settimana"], ["priority_2", "Priorità 2"], ["priority_3", "Priorità 3"],
] as const;

export default function Review() {
  const [week, setWeek] = useState(() => monday(iso()));
  const { data } = useStore();
  const saved = data.weekly_reviews.find((r) => r.week_start === week);
  const end = addDays(week, 6);
  const total = (rows: typeof data.tasks) => sum(inRange(rows, week, end));
  return (
    <Page title="Weekly Review" subtitle={`Settimana del ${fmtDay(week)}`}>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => setWeek(addDays(week, -7))}>← Precedente</button>
        <button className="btn-ghost" disabled={week >= monday(iso())} onClick={() => setWeek(addDays(week, 7))}>Successiva →</button>
      </div>
      <p className="text-sm text-soft">Studio {total(data.study_sessions)} min · Codice {total(data.development_sessions)} min · Focus {total(data.focus_sessions)} min</p>
      <Form key={`${week}:${saved ? "saved" : "new"}`} week={week} />
    </Page>
  );
}

function Form({ week }: { week: string }) {
  const { data, save } = useStore();
  const saved = data.weekly_reviews.find((r) => r.week_start === week);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(QUESTIONS.map(([k]) => [k, String(saved?.[k] ?? "")])));
  const [start, setStart] = useState(v);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const touched = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== start[k]));
    save("weekly_reviews", { ...(saved && { id: saved.id }), week_start: week, ...touched });
    setStart(v);
  };
  return (
    <Card>
      <form onSubmit={submit} className="space-y-3">
        {QUESTIONS.map(([k, label]) => (
          <label key={k} className="block text-sm">{label}
            <textarea className="input mt-1" rows={k.startsWith("priority") ? 1 : 2} maxLength={3000} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </label>
        ))}
        <button className="btn w-full">{saved ? "Aggiorna review" : "Salva review"}</button>
      </form>
    </Card>
  );
}
