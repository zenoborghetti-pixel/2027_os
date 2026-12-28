"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { addDays, fmtDay, iso } from "@/lib/util";
import { Icon } from "./icons";

type Hit = { key: string; href: string; title: string; kind: string };

export function Header() {
  const { data } = useStore();
  const path = usePathname();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<"bell" | "add" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => { setOpen(null); setQ(""); }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); }
      if (e.key === "Escape") { setOpen(null); setQ(""); input.current?.blur(); }
    };
    const outside = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) { setOpen(null); setQ(""); } };
    addEventListener("keydown", key);
    addEventListener("pointerdown", outside);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", outside); };
  }, []);

  const name = (id: unknown) => String(data.subjects.find((s) => s.id === id)?.name ?? "");
  const term = q.trim().toLowerCase();
  const hits: Hit[] = !term ? [] : [
    ...NAV.map((n) => ({ key: n.href, href: n.href, title: n.label, kind: "Sezione" })),
    ...data.tasks.map((r) => ({ key: r.id, href: r.kind === "compito" || r.kind === "recupero" ? "/scuola" : "/", title: String(r.title), kind: "Attività" })),
    ...data.calendar_events.map((r) => ({ key: r.id, href: "/calendario", title: String(r.title), kind: "Evento" })),
    ...data.subjects.map((r) => ({ key: r.id, href: "/scuola", title: String(r.name), kind: "Materia" })),
    ...data.exams.map((r) => ({ key: r.id, href: "/scuola", title: [name(r.subject_id), r.topics].filter(Boolean).join(" · "), kind: "Verifica" })),
    ...data.projects.map((r) => ({ key: r.id, href: "/sviluppo", title: String(r.name), kind: "Progetto" })),
    ...data.development_sessions.map((r) => ({ key: r.id, href: "/sviluppo", title: String(r.topic), kind: "Sessione" })),
    ...data.habits.map((r) => ({ key: r.id, href: "/abitudini", title: String(r.name), kind: "Abitudine" })),
    ...data.social_entries.map((r) => ({ key: r.id, href: "/personale", title: String(r.title), kind: "Diario" })),
    ...data.ideas.map((r) => ({ key: r.id, href: "/idee", title: String(r.title), kind: "Idea" })),
    ...data.personal_goals.map((r) => ({ key: r.id, href: "/idee", title: String(r.title), kind: "Obiettivo" })),
  ].filter((h) => h.title.toLowerCase().includes(term)).slice(0, 8);

  const today = iso(), soon = addDays(today, 3);
  const overdue = data.tasks.filter((t) => String(t.day) < today && !t.done).length;
  const alerts: Hit[] = [
    ...data.exams.filter((e) => !e.done && String(e.day) >= today && String(e.day) <= soon)
      .map((e) => ({ key: e.id, href: "/scuola", title: `${name(e.subject_id)}: ${e.kind}`, kind: fmtDay(String(e.day)) })),
    ...data.fitness_sessions.filter((f) => f.day === today && !f.done)
      .map((f) => ({ key: f.id, href: "/fitness", title: `In programma: ${f.kind}`, kind: "Oggi" })),
    ...(overdue ? [{ key: "overdue", href: "/", title: `${overdue} attività dai giorni scorsi`, kind: "Da decidere" }] : []),
  ];
  const list = (items: Hit[], empty: string) => (
    <div className="card absolute top-full right-0 z-30 mt-2 max-h-[60dvh] w-full overflow-y-auto !bg-surface !p-2 sm:max-w-sm">
      {!items.length && <p className="p-3 text-sm text-soft">{empty}</p>}
      {items.map((h) => (
        <Link key={h.key} href={h.href} onClick={() => { setOpen(null); setQ(""); }} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-sm hover:bg-accent/15">
          <span className="truncate">{h.title}</span>
          <span className="shrink-0 text-xs text-soft">{h.kind}</span>
        </Link>
      ))}
    </div>
  );

  return (
    <header ref={bar} className="relative z-20 flex items-center gap-2 md:gap-3">
      <label className="relative min-w-0 flex-1 md:max-w-md">
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soft" />
        <input ref={input} type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(null); }} placeholder="Cerca nel tuo Personal OS…" aria-label="Cerca" className="input !pl-9" />
        <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md bg-white/10 px-1.5 text-[11px] text-soft lg:block">⌘K</kbd>
      </label>
      <span className="flex-1 max-md:hidden" />
      <button className="btn-ghost !px-0 !size-11" aria-label="Aggiungi rapidamente" aria-expanded={open === "add"} onClick={() => { setQ(""); setOpen(open === "add" ? null : "add"); }}><Icon name="plus" /></button>
      <button className="btn-ghost relative !px-0 !size-11" aria-label={`Notifiche: ${alerts.length}`} aria-expanded={open === "bell"} onClick={() => { setQ(""); setOpen(open === "bell" ? null : "bell"); }}>
        <Icon name="bell" />
        {alerts.length > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" />}
      </button>
      <span className="hidden h-11 items-center gap-2 rounded-xl border border-line bg-white/[0.04] px-3 text-sm lg:flex">
        <Icon name="calendar" className="size-4 text-accent" />
        {new Date().toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "short", year: "numeric" })}
      </span>
      {term && list(hits, "Nessun risultato.")}
      {open === "bell" && list(alerts, "Niente di urgente.")}
      {open === "add" && list([
        { key: "t", href: "/", title: "Attività di oggi", kind: "Dashboard" },
        { key: "v", href: "/scuola", title: "Voto o verifica", kind: "Academics" },
        { key: "s", href: "/sviluppo", title: "Sessione di codice", kind: "Development" },
        { key: "f", href: "/focus", title: "Sessione di focus", kind: "Start Now" },
        { key: "i", href: "/idee", title: "Idea", kind: "Vision" },
      ], "")}
    </header>
  );
}
