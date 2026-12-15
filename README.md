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
- [ ] Phase 3: schema written, migration pending (run `npm run db:migrate`)
- [ ] Phases 4-15: auth, dashboard, payments, reconciliation, invoices, reports, audit, testing, deployment
