import type { Data, Row, Table, Value } from "./types";
import { fmtDay, iso } from "./util";

export type Field = {
  name: string;
  label: string;
  type: "text" | "area" | "number" | "date" | "time" | "select" | "bool" | "subject" | "project" | "goal" | "milestone" | "task" | "lifearea";
  /** Richiede la migrazione core_2027. */
  core?: boolean;
  required?: boolean;
  options?: [string, string][];
  min?: number;
  max?: number;
  step?: number;
  value?: Value | (() => Value);
  /** Vuoto = null. */
  nullable?: boolean;
};
export type Collection = {
  table: Table;
  title: string;
  add: string;
  empty: string;
  fields: Field[];
  line: (r: Row, d: Data) => [string, string];
  sort?: "day" | "dayAsc";
  /** Cosa si perde oltre alla riga, da dire prima di eliminare. */
  warn?: string;
  /** Errore da mostrare prima di salvare, o stringa vuota. */
  check?: (v: Record<string, Value>) => string;
};

const opts = (...v: string[]): [string, string][] => v.map((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)]);
const day: Field = { name: "day", label: "Data", type: "date", required: true, value: () => iso() };
const minutes = (value: number, max = 600): Field => ({ name: "minutes", label: "Minuti", type: "number", required: true, min: 1, max, value });
const time: Field = { name: "time", label: "Ora (facoltativa)", type: "time" };
// max = lo stesso limite del database
const text = (name: string, label: string, required = false, max = 160): Field => ({ name, label, type: "text", required, max });
const area = (name: string, label: string): Field => ({ name, label, type: "area" });
const link = (name: string, label: string, type: Field["type"]): Field => ({ name, label, type, core: true, nullable: true });
export const STATUS: [string, string][] = [["non_iniziato", "Non iniziato"], ["attivo", "In corso"], ["raggiunto", "Completato"], ["sospeso", "Sospeso"], ["cambiato", "Cambiato"]];
export const LEVELS: [string, string][] = [["main", "Main goal"], ["quarterly", "Trimestrale"], ["monthly", "Mensile"]];
const join = (...p: (Value | undefined)[]) => p.filter(Boolean).join(" · ");
const nameOf = (rows: Row[], id: Value | undefined) => rows.find((r) => r.id === id)?.name ?? "";
const d = (r: Row) => fmtDay(String(r.day));

export const C = {
  events: {
    table: "calendar_events", title: "Eventi", add: "Evento", empty: "Nessun evento in questo giorno.",
    warn: "Se si ripete, verrà eliminata tutta la serie.",
    check: (v) => v.end_time && (!v.start_time || String(v.end_time) <= String(v.start_time)) ? "La fine deve venire dopo l'inizio."
      : v.repeat_until && String(v.repeat_until) < String(v.day) ? "La ripetizione non può finire prima dell'inizio." : "",
    fields: [
      text("title", "Titolo", true), day,
      { name: "start_time", label: "Inizio", type: "time" }, { name: "end_time", label: "Fine", type: "time" },
      { name: "repeat", label: "Si ripete", type: "select", value: "none", options: [["none", "No"], ["daily", "Ogni giorno"], ["weekly", "Ogni settimana"], ["monthly", "Ogni mese"]] },
      { name: "repeat_interval", label: "Ogni quante volte (1 = sempre)", type: "number", min: 1, max: 52, value: 1, required: true },
      { name: "repeat_days", label: "Giorni (solo settimanale)", type: "select", value: "", nullable: true, options: [["", "Stesso giorno"], ["12345", "Lun–Ven"], ["135", "Lun, Mer, Ven"], ["246", "Mar, Gio, Sab"]] },
      { name: "repeat_until", label: "Ripeti fino al", type: "date", nullable: true },
      text("location", "Luogo"), area("notes", "Note"),
      link("task_id", "Attività collegata", "task"), link("project_id", "Progetto", "project"), link("goal_id", "Obiettivo", "goal"),
    ],
    line: (r) => [String(r.title), join(r.start_time, r.repeat !== "none" && "si ripete", r.location)],
  },
  dayTasks: {
    table: "tasks", title: "Attività del giorno", add: "Attività", empty: "Nessuna attività in questo giorno.",
    fields: [
      text("title", "Cosa", true), day, time,
      { name: "estimate_min", label: "Durata stimata (minuti)", type: "number", min: 1, max: 1440 },
      { name: "due_date", label: "Scadenza", type: "date", nullable: true },
      { name: "priority", label: "Priorità", type: "bool", value: false },
      { name: "done", label: "Fatto", type: "bool", value: false },
      link("project_id", "Progetto", "project"), link("goal_id", "Obiettivo", "goal"),
    ],
    line: (r) => [String(r.title), join(r.time, r.estimate_min && `${r.estimate_min} min`, r.due_date && `entro ${r.due_date}`, r.priority && "priorità", r.done && "fatto")],
  },
  subjects: {
    table: "subjects", title: "Materie", add: "Materia", empty: "Aggiungi le tue materie per iniziare.",
    warn: "Verranno eliminati anche i suoi voti e le sue verifiche.",
    fields: [text("name", "Nome", true, 60), { name: "target", label: "Obiettivo", type: "number", min: 1, max: 10, step: 0.25, value: 8, required: true }],
    line: (r) => [String(r.name), `Obiettivo ${r.target}`],
  },
  grades: {
    table: "grades", title: "Voti", add: "Voto", empty: "Nessun voto ancora.", sort: "day",
    fields: [
      { name: "subject_id", label: "Materia", type: "subject", required: true },
      { name: "value", label: "Voto (7+ = 7,25)", type: "number", min: 1, max: 10, step: 0.25, required: true },
      { name: "weight", label: "Peso", type: "number", min: 0.25, max: 5, step: 0.25, value: 1, required: true },
      { name: "kind", label: "Tipo", type: "select", options: opts("scritto", "orale", "pratico"), value: "scritto" },
      day,
    ],
    line: (r, data) => [`${r.value} · ${nameOf(data.subjects, r.subject_id)}`, join(r.kind, d(r), r.weight !== 1 && `peso ${r.weight}`)],
  },
  exams: {
    table: "exams", title: "Verifiche e interrogazioni", add: "Verifica", empty: "Nessuna verifica in programma.", sort: "dayAsc",
    fields: [
      { name: "subject_id", label: "Materia", type: "subject", required: true }, day, time,
      { name: "kind", label: "Tipo", type: "select", options: opts("verifica", "interrogazione"), value: "verifica" },
      text("topics", "Argomenti"), { name: "done", label: "Già svolta", type: "bool", value: false },
    ],
    line: (r, data) => [`${nameOf(data.subjects, r.subject_id)} · ${r.kind}`, join(d(r), r.time, r.topics, r.done && "svolta")],
  },
  schoolTasks: {
    table: "tasks", title: "Compiti e argomenti da recuperare", add: "Compito", empty: "Niente in sospeso.", sort: "dayAsc",
    fields: [
      text("title", "Cosa", true),
      { name: "kind", label: "Tipo", type: "select", options: [["compito", "Compito"], ["recupero", "Da recuperare"]], value: "compito" },
      { name: "subject_id", label: "Materia", type: "subject" }, day, time,
      { name: "done", label: "Fatto", type: "bool", value: false },
    ],
    line: (r, data) => [String(r.title), join(r.kind, nameOf(data.subjects, r.subject_id), d(r), r.time, r.done && "fatto")],
  },
  study: {
    table: "study_sessions", title: "Sessioni di studio", add: "Sessione", empty: "Registra la prima sessione, anche di 25 minuti.", sort: "day",
    fields: [{ name: "subject_id", label: "Materia", type: "subject" }, minutes(25), day, text("notes", "Note")],
    line: (r, data) => [`${r.minutes} min · ${nameOf(data.subjects, r.subject_id) || "Studio"}`, join(d(r), r.notes)],
  },
  projects: {
    table: "projects", title: "Progetti", add: "Progetto", empty: "AGEM può essere il primo.",
    fields: [
      text("name", "Nome", true, 80),
      { name: "status", label: "Stato", type: "select", options: opts("idea", "attivo", "pausa", "pubblicato"), value: "attivo" },
      text("technologies", "Linguaggi e tecnologie"), text("next_step", "Prossimo passo"),
      link("goal_id", "Obiettivo", "goal"), link("milestone_id", "Milestone", "milestone"),
    ],
    line: (r) => [String(r.name), join(r.status, r.technologies, r.next_step && `→ ${r.next_step}`)],
  },
  dev: {
    table: "development_sessions", title: "Sessioni di programmazione", add: "Sessione", empty: "Nessuna sessione. Bastano 30 minuti.", sort: "day",
    fields: [
      text("topic", "Argomento", true), minutes(30), day,
      { name: "mode", label: "Fase", type: "select", options: [["learning", "Learning (teoria)"], ["building", "Building (pratica)"], ["review", "Review"]], value: "learning" },
      { name: "project_id", label: "Progetto", type: "project" },
      text("activity", "Attività"), text("result", "Risultato"), area("learned", "Cosa ho imparato"),
      area("errors", "Errore incontrato e come l'ho risolto"), text("next_step", "Prossimo passo"),
    ],
    line: (r) => [`${r.minutes} min · ${r.topic}`, join(r.mode, d(r), r.learned && `Imparato: ${r.learned}`, r.errors && `Errore: ${r.errors}`, r.next_step && `→ ${r.next_step}`)],
  },
  fitness: {
    table: "fitness_sessions", title: "Calendario e diario", add: "Attività", empty: "Pianifica la settimana, recupero compreso.", sort: "day",
    fields: [
      { name: "kind", label: "Tipo", type: "select", options: [["corsa", "Corsa"], ["palestra", "Palestra"], ["sport", "Sport"], ["mobilita", "Mobilità"], ["recupero", "Recupero"]], value: "corsa" },
      day, time, { name: "minutes", label: "Minuti", type: "number", min: 0, max: 600, value: 45, required: true },
      { name: "done", label: "Svolta", type: "bool", value: false }, area("notes", "Note"),
    ],
    line: (r) => [`${r.kind} · ${r.minutes} min`, join(d(r), r.time, r.done ? "svolta" : "pianificata", r.notes)],
  },
  social: {
    table: "social_entries", title: "Diario, esperienze e attività", add: "Voce", empty: "Un momento da ricordare o qualcosa da organizzare.", sort: "day",
    fields: [
      text("title", "Titolo", true),
      { name: "kind", label: "Tipo", type: "select", options: [["diario", "Diario"], ["esperienza", "Esperienza"], ["riflessione", "Riflessione"], ["attivita", "Attività pianificata"], ["decisione", "Decisione importante"]], value: "esperienza" },
      day, area("body", "Racconta"),
    ],
    line: (r) => [String(r.title), join(r.kind, d(r), r.body)],
  },
  goals: {
    table: "personal_goals", title: "Obiettivi", add: "Obiettivo", empty: "Gli obiettivi si possono cambiare quando serve.",
    warn: "Verranno eliminati anche milestone e storico. Per conservarli, segnalo come sospeso.",
    fields: [
      text("title", "Titolo", true),
      { name: "area", label: "Area", type: "lifearea", value: "tecnica" },
      { name: "target_date", label: "Scadenza", type: "date", value: "2027-12-31", required: true },
      { name: "status", label: "Stato", type: "select", options: STATUS, value: "attivo" },
      { name: "level", label: "Livello", type: "select", options: LEVELS, value: "main", core: true },
      { name: "priority", label: "Priorità", type: "select", options: [["1", "Alta"], ["2", "Media"], ["3", "Bassa"]], value: 2, core: true },
      { name: "parent_id", label: "Contribuisce a", type: "goal", core: true, nullable: true },
      { ...area("description", "Descrizione"), core: true }, { ...text("outcome", "Risultato concreto atteso", false, 500), core: true },
    ],
    line: (r) => [String(r.title), join(`entro ${r.target_date}`, STATUS.find((x) => x[0] === r.status)?.[1], r.outcome)],
  },
  milestones: {
    table: "milestones", title: "Milestone", add: "Milestone", empty: "Dividi l'obiettivo in traguardi intermedi.",
    fields: [
      { name: "goal_id", label: "Obiettivo", type: "goal", required: true }, text("title", "Traguardo", true),
      { name: "due_date", label: "Entro", type: "date", nullable: true }, { name: "done", label: "Raggiunta", type: "bool", value: false },
    ],
    line: (r) => [String(r.title), join(r.due_date && `entro ${r.due_date}`, r.done && "raggiunta")],
  },
  ideas: {
    table: "ideas", title: "Idee e visione", add: "Idea", empty: "Scrivila prima che scappi.",
    fields: [
      text("title", "Titolo", true),
      { name: "kind", label: "Tipo", type: "select", options: [["idea", "Idea"], ["impresa", "Imprenditoriale"], ["progetto", "Progetto futuro"], ["competenza", "Competenza"], ["visione", "Lungo termine"]], value: "idea" },
      area("body", "Dettagli"),
    ],
    line: (r) => [String(r.title), join(r.kind, r.body)],
  },
  habits: {
    table: "habits", title: "Gestisci abitudini", add: "Abitudine", empty: "Inizia con due o tre, non dieci.",
    warn: "Verrà eliminato tutto lo storico. Per conservarlo, sospendila invece.",
    fields: [
      text("name", "Nome", true, 80),
      { name: "days", label: "Giorni", type: "select", value: "1234567", options: [["1234567", "Ogni giorno"], ["123456", "Lun–Sab"], ["12345", "Lun–Ven"], ["135", "Lun, Mer, Ven"], ["246", "Mar, Gio, Sab"], ["7", "Domenica"]] },
      { name: "essential", label: "Resta nel Minimum Day", type: "bool", value: false },
      { name: "paused", label: "Sospesa", type: "bool", value: false },
    ],
    line: (r) => [String(r.name), join(r.essential && "essenziale", r.paused && "sospesa")],
  },
} satisfies Record<string, Collection>;
