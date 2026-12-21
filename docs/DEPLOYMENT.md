# Deployment guide

## Services
| Service | Used for |
| --- | --- |
| GitHub (`dejoe659/smartbiz-finance`) | Source code; CI runs lint, type check and tests on every push |
| Neon | The PostgreSQL database (project `smartbiz-finance`) |
| Vercel | Hosting; every push to `main` builds and deploys to production |

## Environment variables
| Name | Purpose | Notes |
| --- | --- | --- |
| `DATABASE_URL` | App database connection | Neon **pooled** string (host contains `-pooler`) |
| `DIRECT_URL` | Prisma migrations | Neon **direct** string |
| `BETTER_AUTH_SECRET` | Signs sessions | At least 16 characters; `openssl rand -base64 32` |
| `NEXT_PUBLIC_SITE_URL` | Public address | `https://smartbiz-finance.vercel.app` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Password-reset email | Optional; without them reset links are only logged on the server |

Set secrets in Vercel under Project > Settings > Environment Variables, marked sensitive. Never commit `.env.local` and never paste a connection string into chat or code.

## Local development
```bash
npm install
cp .env.example .env.local     # fill in the values
npm run db:deploy              # applies prisma/migrations to your database
npm run dev
npm test
```

## Database
The schema is in `prisma/schema.prisma`; the initial migration is `prisma/migrations/20261215112500_init/`. On the live database it was applied and recorded in `_prisma_migrations`, and the 22 tables and 36 foreign keys were checked afterwards. Running `npm run db:deploy` against a **fresh** database has not been tested; after doing it, run `npx prisma migrate status` to confirm there is no drift.

For future schema changes: edit the schema, run `npx prisma migrate dev --name what_changed` on a Neon branch or a development database, commit the migration, then `npm run db:deploy` against production.

## Releasing
1. Commit and push to `main`.
2. Wait for the GitHub CI check to pass.
3. Vercel builds automatically (`prisma generate`, type check, `next build`). A failed build leaves the previous version live.
4. Open the live site and check sign in, the dashboard and one transaction.

## Demo data and accounts
The live database contains a demo business, "Mama Ngozi Provisions", with three demo logins (`demo.owner@example.com`, `demo.accountant@example.com`, `demo.cashier@example.com`) that share a password which was shown in the project chat. **Treat that password as public.** The seeder is `src/server/seed/demo.ts` (idempotent).

Before real customers use the system, remove the demo data. The table names and delete cascades in the statements below were checked against the live database (deleting the business removes its data; deleting a user removes their sessions, login and membership and blanks their name in old audit rows), but the statements themselves have **not been run**. Take a Neon branch or snapshot first and review what they delete:
```sql
DELETE FROM "Business" WHERE id = 'demo_biz';          -- cascades to its transactions, invoices, statements, etc.
DELETE FROM "user" WHERE email IN
  ('demo.owner@example.com','demo.accountant@example.com','demo.cashier@example.com');
```
Also remove the `SEED_TOKEN` variable from Vercel if it is still present.

## Backups
Neon keeps point-in-time history for restores on its plan's retention window. Download the CSV exports (Reports) regularly as an independent copy of the ledger.
