"use client";
import { EntityList } from "@/components/EntityList";
import { Page } from "@/components/ui";
import { C } from "@/lib/collections";

export default function Ideas() {
  return (
    <Page title="Ideas & Vision" subtitle="Scrivi dove vuoi arrivare.">
      <EntityList c={C.ideas} limit={20} />
      <EntityList c={{ ...C.goals, title: "Obiettivi a lungo termine" }} limit={20} />
    </Page>
  );
}
