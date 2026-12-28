import type { IconName } from "@/components/icons";

export const NAV: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: "home" },
  { href: "/calendario", label: "Calendar", short: "Calendario", icon: "calendar" },
  { href: "/scuola", label: "Academics", short: "Scuola", icon: "school" },
  { href: "/focus", label: "Focus & Discipline", short: "Focus", icon: "focus" },
  { href: "/sviluppo", label: "Development", short: "Codice", icon: "code" },
  { href: "/abitudini", label: "Habits", short: "Habits", icon: "habits" },
  { href: "/fitness", label: "Fitness", short: "Fitness", icon: "fitness" },
  { href: "/personale", label: "Social & Personal", short: "Social", icon: "people" },
  { href: "/analisi", label: "Analytics", short: "Analytics", icon: "chart" },
  { href: "/obiettivi", label: "My Goals 2027", short: "Goals", icon: "target" },
  { href: "/principi", label: "My Principles", short: "Principi", icon: "idea" },
  { href: "/piano", label: "Smart Planner", short: "Planner", icon: "calendar" },
  { href: "/assistente", label: "Assistente AI", short: "AI", icon: "focus" },
  { href: "/idee", label: "Ideas & Vision", short: "Idee", icon: "idea" },
  { href: "/review", label: "Weekly Review", short: "Review", icon: "review" },
  { href: "/impostazioni", label: "Settings", short: "Settings", icon: "settings" },
];
// Ordine della sidebar (come nel design); la barra mobile usa le prime 4 di NAV.
export const SIDEBAR = ["/", "/calendario", "/piano", "/obiettivi", "/principi", "/assistente", "/abitudini", "/scuola", "/sviluppo", "/fitness", "/personale", "/focus", "/analisi", "/idee", "/review", "/impostazioni"]
  .map((href) => NAV.find((n) => n.href === href)!);
