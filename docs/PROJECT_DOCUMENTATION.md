# Design and Implementation of an Integrated Business Payment Reconciliation and Financial Management System for SMEs in Nsukka

Live system: https://smartbiz-finance.vercel.app · Source: https://github.com/dejoe659/smartbiz-finance

## 1. Introduction

### 1.1 Background
Small and medium-sized businesses in Nsukka (shops, food vendors, tailors, transport operators, service providers) receive money through several channels: cash, bank transfers, POS terminals, USSD, mobile-money wallets, cheques, QR codes and online payment links. Records are usually kept in notebooks, WhatsApp messages or loose spreadsheets. The bank statement, which is the only independent proof that money arrived, is rarely compared with what the business believes it was paid.

### 1.2 Problem statement
- Payments received by transfer or POS are recorded late, wrongly or not at all.
- Customers who paid less than the amount owed, or paid twice, are not noticed.
- Owners cannot easily see revenue, expenses, profit and who owes them money.
- Employees who handle money cannot be held to account because nothing records who did what.

### 1.3 Aim
To design and implement a web-based system that records a business's payments, income, expenses and invoices, reconciles them against bank statements, and reports on the business's financial position.

### 1.4 Objectives
1. Record payments, income and expenses with a complete, tamper-evident history.
2. Import bank statements as CSV files and match them against recorded payments, with a person approving every uncertain match.
3. Manage customers, suppliers and invoices, and show what is owed.
4. Give owners, accountants and cashiers only the access their role needs, and keep each business's data separate.
5. Produce a dashboard and printable or exportable reports from the recorded data.
6. Keep an audit trail of important actions.

### 1.5 Scope and limits
- The system **does not connect to any bank**. A user exports a statement from their bank and uploads the CSV file. No claim of live bank integration is made.
- It is a management tool, not audited accounting software. Figures are derived from what users record.
- Currency is naira (₦) and the time zone is Africa/Lagos.
- Cash payments cannot appear on a bank statement, so they are excluded from reconciliation figures.

### 1.6 Significance
The system gives small businesses a low-cost way to catch missing, short-paid and duplicated payments, to know who owes them money, and to hold staff accountable, without needing an accountant on site.

## 2. Requirements

### 2.1 Functional requirements
| Module | Requirement |
| --- | --- |
| Authentication | Register a business and owner account; sign in and out; change password; owner resets an employee's password; password reset by email when an email service is configured. |
| Users and roles | Owner, Accountant and Cashier roles; owner adds, deactivates and reactivates employees; deactivation ends their sessions. |
| Business | Edit business name, category, phone, email and address. |
| Bank accounts | The owner adds any number of bank accounts (bank, 10-digit account number, account name, nickname) and switches them off when unused; they are never deleted. Staff can tag a payment, income or expense with an account, and a statement upload with the account it came from. The list is typed in by the owner: there is no live bank connection. |
| Dashboard | Revenue, expenses, gross and net profit, outstanding invoices, reconciliation status, monthly trend and recent transactions, all computed from the database. |
| Payments and transactions | Record payments (optionally against an invoice) by channel (cash, bank transfer, POS, USSD, online, mobile money, cheque, QR code, other), bank account and status; search, filter, sort, paginate; confirm pending payments; void with a reason. |
| Reconciliation | Import CSV statements; score and match rows against payments; auto-match only exact matches; review queue with approve, reject, dispute; manual matching; duplicates; history of runs and decisions. |
| Income and expenses | Record other income and expenses by category; add categories; filter by date and category. |
| Customers and suppliers | Create, edit, search; show history and amount owed; delete only when no history exists. |
| Invoices | Numbered invoices with line items and 7.5% VAT or none; drafts; issue; automatic overdue status; void with reason; printable / save-as-PDF view; record a payment from the invoice. |
| Reports | Profit and loss, revenue by channel, money in and out by bank account, reconciliation summary, receivables aging; CSV export; print. |
| Audit and notifications | Audit trail with filters; notifications for reconciliation results, overdue invoices and long-pending payments. |

### 2.2 Non-functional requirements
- **Security:** hashed passwords, server-side role checks on every page, action and export, per-business data isolation, validated input, response security headers.
- **Integrity:** financial records are never silently deleted; amounts are immutable; multi-table writes are database transactions; reconciliation never finalises an uncertain match on its own.
- **Usability:** responsive layout for phones; clear error messages; naira formatting.
- **Auditability:** every significant action records who, what and when.
- **Maintainability:** typed code, automated tests and continuous checks on every push.

## 3. System design

### 3.1 Architecture
![Architecture](diagrams/architecture.png)

The application is a single Next.js (App Router) project deployed on Vercel. Pages are server components; changes go through Server Actions; two API routes exist (authentication and CSV export). A service layer holds the queries and rules; the reconciliation engine is a set of pure functions with no database dependency. Data is stored in Neon PostgreSQL through Prisma. Pushing to GitHub triggers a Vercel build.

### 3.2 Context and process diagrams
![Context diagram (DFD level 0)](diagrams/dfd-level0.png)

![DFD level 1](diagrams/dfd-level1.png)

### 3.3 Use cases
![Use cases](diagrams/usecases.png)

### 3.4 Entity relationship diagram
The database has 23 tables and 39 relationships. It is shown in three parts so each stays readable; the single full diagram is [diagrams/erd.png](diagrams/erd.png) (zoom in).

**People, business and logs**

![ERD: people](diagrams/erd-people.png)

**Sales and ledger**

![ERD: ledger](diagrams/erd-ledger.png)

**Reconciliation**

![ERD: reconciliation](diagrams/erd-reconciliation.png)

Better Auth also keeps three tables (Session, Account, Verification) linked to User; they are in the full diagram and the data dictionary. Every business record carries a `businessId`. See [DATA_DICTIONARY.md](DATA_DICTIONARY.md) for every column. Important constraints:
- `Transaction (businessId, reference)` and `Payment (businessId, reference)` are unique.
- `BankStatementRecord (businessId, rowHash)` is unique, so importing the same statement twice adds nothing.
- A transaction links to at most one payment, one income or one expense record.
- Amounts are `Decimal(14,2)`.

### 3.5 Access control
![Access control flow](diagrams/rbac.png)

| Permission | Owner | Accountant | Cashier |
| --- | :-: | :-: | :-: |
| Record payments, view transactions | ✓ | ✓ | ✓ (own only) |
| Customers and invoices | ✓ | ✓ | ✓ |
| Income, expenses, suppliers | ✓ | ✓ | |
| Void transactions and invoices | ✓ | ✓ | |
| Run and approve reconciliation | ✓ | ✓ | |
| Reports, audit trail | ✓ | ✓ | |
| Team management, business settings | ✓ | | |

### 3.6 Reconciliation design
![Reconciliation flow](diagrams/reconciliation-flow.png)

Each statement row is scored against each unmatched, successful, non-cash income transaction:

| Evidence | Points |
| --- | --: |
| Reference identical (ignoring case and punctuation) | 50 |
| Reference partly matches (one contains the other, or appears in the narration) | 30 |
| Amount identical | 30 |
| Amount within 20% (only when a reference also matches) | 12 |
| Same day / within 1 day / within 3 days / within 7 days | 10 / 8 / 5 / 2 |
| Payer name found in the narration | up to 10 |

Pairs below 35 points are dropped. Pairs are chosen best-first so each row and each payment is used once. A pair is matched **automatically only** when the reference is identical, the amount is identical and the dates are at most two days apart. Everything else, including a short-paid amount, waits in the review queue where an owner or accountant approves, rejects or disputes it. A rejected pair is never proposed again. Unmatched statement rows get suggested payments for manual matching.

Bank accounts: a statement uploaded for a specific account is compared only with payments recorded against that account or against no account; a statement with no account is compared with every payment still unmatched.

Duplicates: a statement row repeated inside one file is marked DUPLICATE; a recorded payment identical in amount, day and payer to an earlier one, and not matched to the statement, is flagged for review.

### 3.7 Money handling
Amounts are stored as `Decimal(14,2)`, converted with rounding to kobo, and validated on the server (positive, at most two decimals, bounded). Transaction amounts cannot be edited; a mistake is corrected by voiding and re-entering, which leaves both entries and the reason visible.

## 4. Implementation

| Item | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling and UI | Tailwind CSS 4, Lucide icons, Recharts |
| Forms and validation | React Hook Form, Zod |
| Database | Neon PostgreSQL (the only database), Prisma 7 with the Neon adapter |
| Authentication | Better Auth (email and password, scrypt hashing, database sessions) |
| Hosting and source | Vercel, GitHub |
| Testing | Vitest, GitHub Actions |

### 4.1 Screens
Landing, sign in, register, forgot and reset password · Dashboard · Transactions (list, detail, record) · Invoices (list, detail and print, new) · Income · Expenses · Customers · Suppliers · Reconciliation (+ history) · Reports · Notifications · Audit trail · Team · Settings · My account.

### 4.2 Development phases
1 Project setup · 2 Neon and Prisma · 3 Schema and migration · 4 Authentication · 5 Business and team · 6 Dashboard · 7 Payments and transactions · 8 Reconciliation engine · 9 Income and expenses · 10 Customers and suppliers · 11 Invoices · 12 Reports · 13 Audit trail, notifications, password tools · 14 Testing and security · 15 Documentation and handover.

## 5. Testing
52 automated tests cover the reconciliation engine, statement parsing, CSV export safety, role permissions, money and form validation, invoice status, and a static check that every business-data query is scoped by `businessId`. Details, and what is **not** tested, are in [TESTING.md](TESTING.md).

During development a seeded demo business (Mama Ngozi Provisions) was used to exercise the system: 198 transactions, 12 invoices and an 82-row statement with deliberate exact matches, short payments, changed references, duplicates and unknown credits. The reconciliation engine's behaviour on that data was checked with a sample statement. The demo business and its logins were deleted from the live database on 21 December 2026; the seeder remains in the repository (`src/server/seed/demo.ts`).

## 6. Limitations
- No live bank integration; users upload CSV files (maximum about 900 KB or 5,000 rows each).
- Invoice line items are free text; there is no product catalogue screen.
- Notifications are shared by everyone in the business (one read state).
- Password-reset emails use Resend's test sender, which only delivers to the Resend account owner; to email other users a domain must be verified. Owners can also reset employees' passwords directly.
- Each user belongs to one business.
- No end-to-end browser tests; no Content-Security-Policy; rate limiting covers sign-in only.
- Invoices print through the browser's "save as PDF"; there is no server-generated PDF file.
- Figures are management figures, not audited accounts.

## 7. Recommendations and future work
Direct bank or payment-gateway feeds (for example Paystack or Flutterwave webhooks); SMS or WhatsApp payment reminders; a product and stock module; multiple businesses per user; recurring invoices; server-generated PDF receipts; browser-based end-to-end tests.

## 8. Conclusion
The system meets the stated objectives: it records payments, income, expenses and invoices; reconciles them against uploaded bank statements while leaving uncertain decisions to people; separates each business's data and each employee's access; and reports on the result. It is deployed and publicly reachable, with its limits stated above.
