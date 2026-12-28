// Browser vero contro un server Supabase simulato. Richiede una build avviata:
//   NEXT_PUBLIC_SUPABASE_URL=http://supabase.test NEXT_PUBLIC_SUPABASE_ANON_KEY=test npm run build && npm start
import { chromium } from "playwright";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const API = "http://supabase.test";
const UID = "00000000-0000-4000-8000-000000000001";
const NATURAL = { profiles: "user_id", habit_completions: "habit_id,day", daily_metrics: "user_id,day", weekly_reviews: "user_id,week_start", habit_schedules: "habit_id,valid_from" };
const LIMITS = { subjects: 60, habits: 80, projects: 80 }; // gli stessi CHECK del database
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
let db = {}, log = [], absent = new Set(), down = false;

async function server(route) {
  const req = route.request(), url = new URL(req.url()), method = req.method();
  const send = (status, json) => route.fulfill({ status, headers: cors, ...(json === undefined ? {} : { json }) });
  if (method === "OPTIONS") return send(204);
  if (!url.pathname.startsWith("/rest/v1/")) return send(200, {});
  const table = url.pathname.split("/").pop();
  log.push(`${method} ${table}`);
  if (down) return send(503, { message: "down" });
  if (absent.has(table)) return send(404, { code: "PGRST205", message: `Could not find the table '${table}'` });
  db[table] ??= [];
  const filters = [...url.searchParams].filter(([, v]) => v.startsWith("eq.")).map(([k, v]) => [k, v.slice(3)]);
  const hit = (row) => filters.every(([k, v]) => String(row[k]) === v);
  if (method === "GET") return send(200, db[table]);
  if (method === "DELETE") { db[table] = db[table].filter((r) => !hit(r)); return send(204); }
  const body = [req.postDataJSON()].flat()[0];
  if (LIMITS[table] && body.name?.length > LIMITS[table]) return send(400, { code: "23514", message: "violates check constraint" });
  if (method === "PATCH") {
    const found = db[table].filter(hit);
    found.forEach((r) => Object.assign(r, body));
    return send(200, found.map((r) => ({ id: r.id })));
  }
  const keys = (NATURAL[table] ?? "id").split(",");
  const old = db[table].find((r) => keys.every((k) => r[k] === body[k]));
  if (old) Object.assign(old, body);
  else db[table].push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...body });
  return send(201);
}

const browser = await chromium.launch();
const session = JSON.stringify({ access_token: "x.y.z", refresh_token: "r", expires_at: 4102444800, expires_in: 999999999, token_type: "bearer", user: { id: UID, email: "t@example.test", aud: "authenticated" } });
const errors = [];
async function device(options = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...options });
  await context.addInitScript((s) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("sb-supabase-auth-token", s); sessionStorage.setItem("seeded", "1"); } }, session);
  await context.route(`${API}/**`, server);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  return { context, page };
}
const settle = (page) => page.waitForTimeout(900);
const open = async (page, path = "/") => { await page.goto(APP + path); await settle(page); };
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
let bad = 0;
const check = (label, ok, info = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : " " + info}`); if (!ok) bad++; };
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const task = () => ({ id: "11111111-1111-4111-8111-111111111111", user_id: UID, title: "Original", day: today, kind: "altro", priority: false, done: false, subject_id: null, time: null, created_at: new Date().toISOString() });
const reset = (seed = {}) => { db = seed; log = []; absent = new Set(); down = false; };

// Login: nessuna registrazione
{ reset(); const context = await browser.newContext(); const page = await context.newPage(); await context.route(`${API}/**`, server); await open(page);
  check("S1 nessun pulsante di registrazione", (await page.getByText(/Registrati|Crea account/).count()) === 0);
  await context.close(); }

// B1
{ reset(); const { context, page } = await device(); await open(page, "/scuola");
  await page.getByRole("button", { name: "+ Materia" }).click();
  const field = page.getByLabel("Nome", { exact: true });
  check("B1 il form rispetta il limite del database", (await field.getAttribute("maxlength")) === "60");
  await field.evaluate((el) => el.removeAttribute("maxlength")); await field.fill("x".repeat(70));
  await page.getByRole("button", { name: "Salva" }).click(); await settle(page); await settle(page);
  const panel = page.getByText("1 modifica non salvata sul server");
  check("B1 la modifica rifiutata è visibile", await panel.isVisible());
  await page.reload(); await settle(page);
  check("B1 resta dopo il ricaricamento", await panel.isVisible());
  await panel.click(); await page.getByRole("button", { name: "Riprova" }).click(); await settle(page);
  check("B1 riprova senza perderla", (await stored(page, `pos:${UID}:failed`)).length === 1);
  if (!(await page.getByRole("button", { name: "Scarta" }).isVisible())) await panel.click();
  await page.getByRole("button", { name: "Scarta" }).click();
  check("B1 si può scartare", (await stored(page, `pos:${UID}:failed`)).length === 0);
  await context.close(); }

// B2
{ reset({ tasks: [task()] }); const a = await device(), b = await device(); await open(a.page); await open(b.page);
  await a.context.setOffline(true);
  await a.page.getByRole("button", { name: "Modifica Original" }).click(); await a.page.getByLabel("Titolo attività").fill("Rinominata"); await a.page.getByRole("button", { name: "Salva" }).click();
  await b.page.getByRole("checkbox", { name: "Original" }).click(); await settle(b.page);
  await a.context.setOffline(false); await settle(a.page); await settle(a.page);
  check("B2 restano entrambe le modifiche", db.tasks[0].done === true && db.tasks[0].title === "Rinominata", JSON.stringify(db.tasks[0]));
  // B3
  await b.page.reload(); await settle(b.page);
  await a.context.setOffline(true); await a.page.getByRole("button", { name: "Priorità" }).first().click();
  await b.page.getByRole("button", { name: /^Elimina/ }).first().click(); await settle(b.page);
  await a.context.setOffline(false); await settle(a.page); await settle(a.page);
  check("B3 la riga eliminata non riappare", db.tasks.length === 0, JSON.stringify(db.tasks));
  check("B3 chi era offline viene avvisato", await a.page.getByText("1 modifica non salvata sul server").isVisible());
  // B4
  log = []; await b.page.getByLabel("Nuova attività").fill("una"); await b.page.getByRole("button", { name: "Aggiungi", exact: true }).click(); await settle(b.page);
  check("B4 un salvataggio = una richiesta", log.length === 1, log.join(","));
  await a.context.close(); await b.context.close(); }

// Server giù: la coda resta e riparte
{ reset(); const { context, page } = await device(); await open(page);
  down = true; await page.getByLabel("Nuova attività").fill("in attesa"); await page.getByRole("button", { name: "Aggiungi", exact: true }).click(); await settle(page);
  check("503: la modifica resta in coda", (await stored(page, `pos:${UID}:queue`)).length === 1);
  down = false; await page.reload(); await settle(page);
  check("503: parte appena il server torna", db.tasks?.length === 1 && (await stored(page, `pos:${UID}:queue`)).length === 0);
  await context.close(); }

// Coda nel formato v3 ancora sul dispositivo
{ reset(); const { context, page } = await device(); await open(page);
  await page.evaluate(([u, row]) => localStorage.setItem(`pos:${u}:queue`, JSON.stringify([{ key: "k", table: "tasks", row }, { key: "k2", table: "tasks", remove: "assente" }])), [UID, task()]);
  await page.reload(); await settle(page);
  check("la coda della v3 viene inviata", db.tasks?.length === 1 && (await stored(page, `pos:${UID}:queue`)).length === 0);
  await context.close(); }

// Migrazione non ancora applicata: l'app continua a funzionare
{ reset({ tasks: [task()] }); absent.add("habit_schedules"); const { context, page } = await device(); await open(page);
  check("tabella mancante: il resto si sincronizza", await page.getByRole("checkbox", { name: "Original" }).isVisible());
  await context.close(); }

// Due schede offline
{ reset(); const { context, page } = await device(); const other = await context.newPage(); await open(page); await open(other);
  await context.setOffline(true);
  for (const [p, t] of [[page, "scheda 1"], [other, "scheda 2"]]) { await p.getByLabel("Nuova attività").fill(t); await p.getByRole("button", { name: "Aggiungi", exact: true }).click(); await settle(p); }
  check("C5 ogni scheda vede le modifiche dell'altra", await page.getByRole("checkbox", { name: "scheda 2" }).isVisible());
  await context.setOffline(false); await settle(page); await settle(other);
  check("C5 nessun doppione sul server", db.tasks?.length === 2, String(db.tasks?.length));
  await context.close(); }

// Arretrati, abitudini, timer
{ const old = { ...task(), title: "Vecchia", day: "2020-01-01" };
  reset({ tasks: [old], habits: [{ id: "22222222-2222-4222-8222-222222222222", user_id: UID, name: "Leggere", days: "1234567", essential: false, paused: false, created_at: "2026-01-01T10:00:00Z" }] });
  const { context, page } = await device();
  let asked = ""; page.removeAllListeners("dialog"); page.on("dialog", (d) => { asked = d.message(); void d.dismiss(); });
  await open(page); await page.getByText(/rimaste dai giorni scorsi/).click(); await page.getByRole("button", { name: "Lascia andare" }).click();
  check("C1 chiede conferma e annullando non elimina", asked.includes("Vecchia") && db.tasks.length === 1);
  await open(page, "/abitudini"); await page.getByRole("button", { name: "Elimina Leggere" }).click();
  check("C3 la conferma cita lo storico", asked.includes("storico"), asked);
  await page.getByRole("button", { name: "Modifica Leggere" }).click(); await page.getByLabel("Giorni").selectOption("135"); await page.getByRole("button", { name: "Salva" }).click(); await settle(page);
  check("C2 il cambio di frequenza salva lo storico", db.habit_schedules?.length === 2 && db.habit_schedules.some((s) => s.days === "1234567"), JSON.stringify(db.habit_schedules));
  await page.evaluate((u) => localStorage.setItem(`pos:${u}:timer`, JSON.stringify({ id: "33333333-3333-4333-8333-333333333333", activity: "Greco", step: "", minutes: 1, start: Date.now() - 57000, end: Date.now() + 1500, distractions: [] })), UID);
  await open(page, "/idee"); await page.waitForTimeout(2500);
  check("C8 allo scadere registra da qualsiasi pagina", db.focus_sessions?.length === 1 && db.focus_sessions[0].activity === "Greco");
  check("C8 avvisa", await page.getByText(/è stata registrata/).isVisible());
  await page.reload(); await settle(page);
  check("C8 nessuna doppia registrazione", db.focus_sessions.length === 1);
  check("C6 il timer è separato per utente", (await stored(page, "pos:timer")) === null);
  await context.close(); }

// Service worker e header
{ reset(); const { context, page } = await device({ serviceWorkers: "allow" }); await open(page); await page.evaluate(() => navigator.serviceWorker.ready); await settle(page); await settle(page);
  const names = await page.evaluate(() => caches.keys());
  check("C7 cache con nome legato alla versione", names.length === 1 && names[0] !== "pos-v1" && names[0] !== "pos-dev", names.join());
  await context.setOffline(true); await page.reload(); await settle(page);
  check("offline: l'app si ricarica", await page.locator("h1").first().isVisible());
  const headers = (await (await fetch(APP)).headers);
  check("S2 header di sicurezza", ["content-security-policy", "x-frame-options", "x-content-type-options", "referrer-policy"].every((h) => headers.get(h)));
  await context.close(); }

// Calendario
{ reset({ tasks: [task()] }); const { context, page } = await device({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }); await open(page, "/calendario");
  check("calendario: aggrega le attività", await page.getByText("Original").first().isVisible());
  await page.getByRole("button", { name: "+ Evento" }).click();
  await page.getByLabel("Titolo").fill("Lezione"); await page.getByLabel("Inizio").fill("10:00"); await page.getByLabel("Fine").fill("09:00"); await page.getByRole("button", { name: "Salva" }).click();
  check("calendario: blocca un orario impossibile", await page.getByText("La fine deve venire dopo").isVisible());
  await page.getByLabel("Fine").fill("12:00"); await page.getByRole("button", { name: "Salva" }).click(); await settle(page);
  check("calendario: evento salvato", db.calendar_events?.length === 1 && db.calendar_events[0].repeat_days === null, JSON.stringify(db.calendar_events));
  check("calendario: tempo occupato", await page.getByText(/Occupato 2h/).isVisible());
  for (const view of ["settimana", "mese"]) {
    await page.getByRole("button", { name: view, exact: true }).click(); await settle(page);
    check(`calendario ${view}: nessuno scroll orizzontale`, (await page.evaluate(() => document.documentElement.scrollWidth)) <= 375);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${view}.png` });
  }
  await context.close(); }
{ reset({ tasks: [task()] }); absent = new Set(["calendar_events"]); const { context, page } = await device(); await open(page, "/calendario");
  check("calendario senza migrazione: funziona in sola lettura degli eventi", await page.getByText(/dopo l'aggiornamento del database/).isVisible() && await page.getByText("Original").first().isVisible());
  check("calendario senza migrazione: niente campi non salvabili", (await page.getByRole("button", { name: "+ Evento" }).count()) === 0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/desktop.png` });
  await context.close(); }

// 2027: principi, obiettivi, planner
for (const [name, options] of [["iphone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
  reset({ tasks: [task()], profiles: [{ id: "22222222-2222-4222-8222-222222222222", user_id: UID, display_name: "Test", grade_target: 8 }] });
  const { context, page } = await device(options);
  await open(page, "/principi");
  await page.getByRole("button", { name: "+ Principio" }).click();
  await page.getByLabel("Titolo del principio").fill("Finisco ciò che inizio"); await page.getByRole("button", { name: "Salva" }).first().click(); await settle(page);
  check(`${name}: principio salvato`, db.principles?.length === 1, JSON.stringify(db.principles));
  await open(page, "/obiettivi");
  await page.getByRole("button", { name: "+ Obiettivo" }).click();
  await page.getByLabel("Titolo").fill("Imparare TypeScript"); await page.getByRole("button", { name: "Salva" }).click(); await settle(page);
  check(`${name}: obiettivo salvato con priorità numerica`, db.personal_goals?.[0]?.priority === 2 && db.personal_goals[0].parent_id === null, JSON.stringify(db.personal_goals));
  await page.getByRole("button", { name: /Imparare TypeScript/ }).first().click();
  await page.getByRole("button", { name: "+ Milestone" }).click();
  await page.getByLabel("Traguardo").fill("Primo progetto"); await page.getByRole("button", { name: "Salva" }).click(); await settle(page);
  check(`${name}: milestone collegata`, db.milestones?.[0]?.goal_id === db.personal_goals[0].id, JSON.stringify(db.milestones));
  await open(page, "/piano");
  await page.getByLabel("Richiesta in linguaggio naturale").fill("Domani devo studiare latino per un'ora e andare in palestra");
  await page.getByRole("button", { name: "Prepara" }).click();
  check(`${name}: nulla scritto prima della conferma`, db.tasks.length === 1);
  await page.getByRole("button", { name: /Conferma e aggiungi \(2\)/ }).click(); await settle(page);
  check(`${name}: scritto dopo la conferma`, db.tasks.length === 3);
  for (const path of ["/", "/obiettivi", "/principi", "/piano", "/assistente", "/analisi"]) {
    await open(page, path);
    check(`${name} ${path}: nessuno scroll orizzontale`, (await page.evaluate(() => document.documentElement.scrollWidth)) <= options.viewport.width);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}${path === "/" ? "-home" : path.replace("/", "-")}.png`, fullPage: true });
  }
  const res = await page.request.post(`${APP}/api/ai`, { data: {} });
  check(`${name}: AI rifiuta chi non è autenticato`, res.status() === 401);
  await context.close();
}
{ reset(); absent = new Set(["milestones", "life_areas", "principles", "principle_links", "reflections", "goal_checkins", "principle_revisions", "weekly_reports"]);
  const { context, page } = await device(); await open(page, "/obiettivi");
  await page.getByRole("button", { name: "+ Obiettivo" }).click();
  await page.getByLabel("Titolo").fill("Senza migrazione"); await page.getByRole("button", { name: "Salva" }).click(); await settle(page);
  check("senza core_2027: non invia colonne nuove", db.personal_goals?.length === 1 && !("level" in db.personal_goals[0]) && !("parent_id" in db.personal_goals[0]), JSON.stringify(db.personal_goals));
  await context.close(); }

check("nessun errore in console", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(bad ? 1 : 0);
