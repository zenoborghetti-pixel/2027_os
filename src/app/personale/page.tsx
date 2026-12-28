"use client";
import { EntityList } from "@/components/EntityList";
import { Page } from "@/components/ui";
import { C } from "@/lib/collections";

export default function Personal() {
  return (
    <Page title="Social & Personal" subtitle="Nessun punteggio: solo persone, esperienze e riflessioni.">
      <EntityList c={C.social} />
      <EntityList c={{ ...C.goals, title: "Obiettivi sociali" }} filter={(g) => g.area === "sociale"} limit={20} />
    </Page>
  );
}
