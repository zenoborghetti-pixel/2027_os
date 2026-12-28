"use client";
import { EntityList } from "@/components/EntityList";
import { Card, Empty, Page, Stat } from "@/components/ui";
import { C } from "@/lib/collections";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, inRange, iso, sum } from "@/lib/util";

export default function Development() {
  const { data } = useStore();
  const month = inRange(data.development_sessions, addDays(iso(), -29), iso());
  const sessions = [...data.development_sessions].sort((a, b) => String(b.day).localeCompare(String(a.day)));
  const logs = [["learned", "Concetti imparati", "Compila «Cosa ho imparato» in una sessione."], ["errors", "Diario degli errori", "Gli errori risolti compaiono qui."]] as const;
  return (
    <Page title="Development" subtitle="Learning, Building, Review. Scrivi tu il codice, poi chiedi aiuto.">
      <div className="grid grid-cols-3 gap-3">
        {(["learning", "building", "review"] as const).map((m) => (
          <Stat key={m} label={m} value={`${sum(month.filter((s) => s.mode === m))}′`} hint="ultimi 30 giorni" />
        ))}
      </div>
      <EntityList c={C.dev} />
      <div className="grid gap-4 lg:grid-cols-2">
        {logs.map(([key, title, empty]) => {
          const rows = sessions.filter((x) => x[key]);
          return (
            <Card key={key} title={title}>
              {!rows.length && <Empty>{empty}</Empty>}
              <div className="max-h-72 overflow-y-auto">
                {rows.map((x) => (
                  <div key={x.id} className="border-b border-line py-2 last:border-0">
                    <p className="text-sm break-words">{String(x[key])}</p>
                    <p className="text-xs text-soft">{String(x.topic)} · {fmtDay(String(x.day))}</p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
      <EntityList c={C.projects} />
      <EntityList c={{ ...C.goals, title: "Percorso e obiettivi tecnici" }} filter={(g) => g.area === "tecnica"} limit={20} />
    </Page>
  );
}
