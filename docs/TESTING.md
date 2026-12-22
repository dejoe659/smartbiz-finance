# Testing and security notes

Run the automated checks with `npm test` (Vitest). CI runs lint, the type check and these tests on every push.

## What is tested automatically (52 tests)

| Area | What the tests prove |
| --- | --- |
| Reconciliation engine | Exact reference + amount + date auto-matches; any difference sends the pair to a person; short-paid amounts become partial matches; one statement row matches at most one payment; rejected pairs are never proposed again; duplicate payments are flagged (later one only). |
| Statement CSV parsing | Date formats (YYYY-MM-DD, DD/MM/YYYY, DD-Mon-YYYY, never MM/DD), amounts with ₦/commas/brackets, quoted fields and BOM, debit rows skipped and counted, bad rows reported with line numbers, missing columns and oversized files rejected. |
| CSV export | Fields are quoted and spreadsheet formulas (`=`, `+`, `@`) are neutralised. |
| Role permissions | Cashier cannot reach income, expenses, reconciliation, reports, voiding, team or settings; accountant cannot manage the business or team; owner has everything. |
| Money rules | Zero, negative, over-precise, absurd and NaN amounts are rejected; invoices need valid items and a permitted VAT rate; invoice status follows payments and due date; rounding is to the kobo. |
| Input validation | Nigerian phone formats, password change rules, registration password length. |
| Bank accounts and channels | Account numbers must be exactly 10 digits; only the last four digits are shown in lists; the new channels (mobile money, cheque, QR code) are accepted and labelled; the matching engine is unchanged. |
| Tenant isolation (static) | Every Prisma query on business data in `src/server` and `src/app` mentions `businessId`, or is on a short allow-list of queries that act on a record already loaded through a scoped query. A deliberate removal of `businessId` was confirmed to make the test fail. |

## Security measures in the code

- Passwords are hashed by Better Auth (scrypt). Sessions are HTTP-only cookies. Sign-in is rate limited by Better Auth.
- Every page checks the session and role on the server (`requireBusinessContext`); every server action and the CSV export route check again (`requireActionContext`). Hiding a menu item is never the only protection.
- Every query is filtered by the signed-in user's business. Cashiers only see transactions they recorded.
- Financial records are never deleted. Transactions and invoices are voided with a reason; amounts cannot be edited; customers or suppliers with history cannot be deleted.
- Money inputs are validated on the server with Zod regardless of what the browser sends. Writes that touch several tables run in database transactions.
- Reconciliation never finalises an uncertain match without a person approving it.
- Important actions are written to the audit trail with the user and details.
- Response headers: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`. Vercel adds HSTS.
- `npm audit --omit=dev` reported 0 vulnerabilities on 21 Dec 2026.

## Not covered, and why it matters

- **No browser (end-to-end) tests.** The screens were built and type-checked, and the deployment builds, but no automated test clicks through them. Register a test business and walk through each screen by hand before relying on it.
- **No live-database isolation test.** The isolation check is static. It catches a forgotten `businessId` but is not a penetration test.
- **No Content-Security-Policy header.** A strict one needs nonce handling that has not been set up.
- **Rate limiting covers sign-in only.** Other endpoints rely on authentication.
- **Password reset by email is configured but not tested end to end.** It uses Resend's test sender, which only delivers to the Resend account owner, so it cannot reach employees until a domain is verified. Owners can reset an employee's password from the Team page.
- **Bank accounts are not clicked through in a browser.** The validation, masking and engine behaviour are unit-tested, but the account-aware matching (`assignByAccount`) and the signed-in screens were not exercised against real data. Account numbers are stored in plain text in the database and shown in full only to the owner on the Bank accounts page.
- Figures are management figures, not audited accounts.
