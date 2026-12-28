# Personal OS 2027

## Avvio in locale
1. Node.js 20.9 o superiore, poi `npm install`.
2. Copia `.env.local.example` in `.env.local` con un progetto Supabase **di sviluppo**.
3. `npm run dev`.

## Test
`npm test` (logica) · `npm run test:db` (migrazioni e permessi) · `npm run test:e2e` (browser, backend simulato).
Per i test nel browser la prima volta: `npx playwright install chromium`.

## Deploy
Su Vercel il deploy di produzione usa le variabili d'ambiente o, se mancano, il progetto di produzione.
Anteprime e sviluppo richiedono le variabili esplicite.

## Database
`supabase/migrations/` = già applicate al progetto di produzione. `supabase/pending/` = da applicare dopo il deploy del client.
Non usare mai una chiave `service_role` nel browser.

## Funzioni 2027
- `/obiettivi`, `/principi`, `/piano`, `/assistente`; Life Score e Life Balance in `/analisi`.
- Richiedono `supabase/pending/core_2027.sql` (solo aggiunte). Finché manca, l'app le nasconde.
- AI: `GEMINI_API_KEY` solo lato server (vedi `.env.local.example`). Provider in `src/lib/ai/`.
- Al modello non vengono inviati diario, riflessioni né testi personali.

## Annullare core_2027
Eliminare le tabelle nuove e le colonne aggiunte; i dati preesistenti non sono modificati.
