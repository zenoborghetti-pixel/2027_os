// Applica tutte le migrazioni a un Postgres in memoria e controlla permessi e isolamento.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";

const db = new PGlite();
const dir = new URL("../supabase/migrations/", import.meta.url);
const run = (sql) => db.exec(sql);
const rows = async (sql) => (await db.query(sql)).rows;
let bad = 0;
const check = (label, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) bad++; };
const rejects = async (label, sql) => { try { await run(sql); check(label, false); } catch { check(label, true); } };

await run(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;`);
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
await run(`insert into auth.users values ('${A}')`);
for (const f of fs.readdirSync(dir).sort()) await run(fs.readFileSync(new URL(f, dir), "utf8"));

const pending = new URL("../supabase/pending/", import.meta.url);
for (const f of fs.readdirSync(pending).sort()) await run(fs.readFileSync(new URL(f, pending), "utf8"));
check("RLS su tutte le tabelle", !(await rows(`select 1 from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity`)).length);
check("anon senza permessi", !(await rows(`select 1 from information_schema.role_table_grants where grantee='anon' and table_schema='public'`)).length);
check("nessun TRUNCATE ad authenticated", !(await rows(`select 1 from information_schema.role_table_grants where grantee='authenticated' and privilege_type='TRUNCATE' and table_schema='public'`)).length);
await rejects("registrazione di un secondo account bloccata", `insert into auth.users values ('${B}')`);

await run(`set test.uid='${A}'; set role authenticated;
insert into habits(id,name) values ('10000000-0000-4000-8000-000000000001','h');
insert into habit_schedules(habit_id,valid_from,days) values ('10000000-0000-4000-8000-000000000001','2027-01-04','1');`);
await run(`set test.uid='${B}'`);
check("un altro utente non vede nulla", (await rows(`select (select count(*) from habits) + (select count(*) from habit_schedules) as n`))[0].n == 0);
await rejects("un altro utente non può collegarsi alle righe di A", `insert into habit_schedules(habit_id,valid_from,days) values ('10000000-0000-4000-8000-000000000001','2027-02-01','1')`);
await run(`set test.uid='${A}'`);
await rejects("evento che finisce prima di iniziare", `insert into calendar_events(title,day,start_time,end_time) values ('e','2027-01-04','10:00','09:00')`);
process.exit(bad ? 1 : 0);
