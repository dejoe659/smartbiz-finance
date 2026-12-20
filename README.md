# SmartBiz Finance

An integrated business payment reconciliation and financial management system for small and medium-sized businesses in Nsukka, Enugu State, Nigeria.

## Stack
Next.js (App Router) · TypeScript · Tailwind CSS · Recharts · Lucide · Zod · React Hook Form · Neon PostgreSQL · Prisma · Better Auth · Vercel

## Getting started
```bash
npm install
cp .env.example .env.local   # then fill in your Neon strings and secret
npm run dev
```

Never commit `.env.local`.

## Progress
- [x] Phase 1: project setup
- [x] Phase 2: Neon + Prisma config
- [x] Phase 3: schema and initial migration applied to Neon
- [x] Phase 4: authentication (register, login, reset, RBAC helpers)
- [x] Phase 5: app layout, business settings, team management
- [x] Phase 6: financial dashboard with live figures and charts, demo data loader
- [x] Phase 7: payments and transactions (search, filters, sorting, pagination, void with audit trail)
- [x] Phase 8: reconciliation engine (CSV statement import, scoring, review queue, manual match, history)
- [x] Phase 9: income and expenses (ledger-backed, categories, filters)
- [x] Phase 10: customers and suppliers (search, history, safe delete)
- [x] Phase 11: invoices (numbering, VAT, drafts, void, printable PDF view, record payment from invoice)
- [x] Phase 12: reports (profit and loss, channels, reconciliation summary, receivables aging, CSV export, print)
- [x] Phase 13: audit trail, notifications (overdue and pending reminders), show/hide password, change and reset password
- [ ] Phases 14-15: testing, final deployment
