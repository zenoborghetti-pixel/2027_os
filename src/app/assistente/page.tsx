"use client";
import { useState, type FormEvent } from "react";
import { useCore } from "@/components/core";
import { Card, Empty, Page } from "@/components/ui";
import type { Message } from "@/lib/ai/provider";
import { ask } from "@/lib/ask";
import { context, weekStats } from "@/lib/coach";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, iso, monday } from "@/lib/util";

export default function Assistant() {
  const { data, save, online } = useStore();
  const core = useCore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const today = iso(), week = monday(today);
  const [shown, setShown] = useState("");
  const reports = [...data.weekly_reports].sort((a, b) => String(b.week_start).localeCompare(String(a.week_start)));
  const report = reports.find((r) => r.week_start === shown) ?? reports[0];

  const run = async (job: () => Promise<void>) => {
    setBusy(true); setProblem("");
    try { await job(); } catch (e) { setProblem(e instanceof Error ? e.message : "Errore."); }
    setBusy(false);
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const next: Message[] = [...messages, { role: "user", text: text.trim() }];
    void run(async () => {
      const answer = await ask(context(data, today), next);
      setMessages([...next, { role: "assistant", text: answer }]);
      setText("");
    });
  };
  // fino a giovedì si analizza la settimana appena chiusa
  const target = new Date().getDay() >= 1 && new Date().getDay() <= 4 ? addDays(week, -7) : week;
  const coach = () => run(async () => {
    const body = await ask(context(data, today), [{ role: "user", text: `Analizza la settimana del ${target}. Dati della settimana: ${JSON.stringify(weekStats(data, target, today))}` }], "coach");
    save("weekly_reports", { week_start: target, body });
    setShown(target);
  });

  return (
    <Page title="Assistente AI" subtitle="Vede calendario, attività, obiettivi, principi e progressi. Non vede diario e riflessioni. Non modifica nulla.">
      {problem && <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">{problem}</p>}
      <Card title="Chiedi">
        {!messages.length && <Empty>Per esempio: quali obiettivi sto trascurando?</Empty>}
        {messages.map((m, i) => <p key={i} className={`my-2 rounded-xl border border-line p-3 text-sm whitespace-pre-wrap ${m.role === "user" ? "ml-8 bg-accent/10" : "mr-8"}`}>{m.text}</p>)}
        <form onSubmit={send} className="mt-2 flex gap-2">
          <input className="input min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Domanda" placeholder="Scrivi una domanda…" />
          <button className="btn" disabled={busy || !online || !text.trim()}>{busy ? "…" : "Invia"}</button>
        </form>
      </Card>
      {core && (
        <Card title="AI Weekly Coach" action={<button className="btn-ghost !min-h-9" disabled={busy || !online} onClick={() => void coach()}>Analizza settimana del {fmtDay(target)}</button>}>
          {!report ? <Empty>Nessuna analisi ancora.</Empty> : (
            <>
              <select className="input mb-3 !w-auto" aria-label="Analisi precedenti" value={String(report.week_start)} onChange={(e) => setShown(e.target.value)}>
                {reports.map((r) => <option key={r.id} value={String(r.week_start)}>Settimana del {fmtDay(String(r.week_start))}</option>)}
              </select>
              <p className="text-sm whitespace-pre-wrap">{String(report.body)}</p>
            </>
          )}
        </Card>
      )}
    </Page>
  );
}
