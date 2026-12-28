# Personal OS 2027

## Avvio in locale
1. Node.js 20.9 o superiore, poi `npm install`.
2. Copia `.env.example` in `.env.local` con un progetto Supabase **di sviluppo**.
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
