import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Static tenant-isolation check. Every Prisma query on business data under src/server and src/app must
 * mention businessId in its arguments, unless it is on the allow-list below with a reason.
 * This is a code check, not a penetration test: it catches a forgotten businessId, nothing more.
 */
const ROOTS = ["src/server", "src/app"];
const SCOPED_MODELS = ["customer", "supplier", "product", "invoice", "invoiceItem", "payment", "transaction", "income", "expenseCategory", "expense", "bankStatementImport", "bankStatementRecord", "reconciliation", "reconciliationMatch", "notification", "auditLog", "bankAccount"];
const OPS = ["findFirst", "findMany", "findUnique", "update", "updateMany", "delete", "deleteMany", "count", "aggregate", "groupBy", "create", "createMany"];

// "file:model.op" entries that are safe because the id was already loaded through a businessId-scoped query in the same function.
const ALLOW = new Set<string>([
  "src/server/actions/invoices.ts:invoice.update",       // after findFirst({ id, businessId })
  "src/server/actions/parties.ts:customer.delete",       // after findFirst({ id, businessId })
  "src/server/actions/parties.ts:supplier.delete",       // after findFirst({ id, businessId })
  // Transactions: the payment and invoice ids come from a transaction loaded with { id, businessId } in the same DB transaction.
  "src/server/actions/transactions.ts:transaction.update",
  "src/server/actions/transactions.ts:payment.update",
  "src/server/actions/transactions.ts:invoice.update",
  "src/server/actions/bank-accounts.ts:bankAccount.update", // after findFirst({ id, businessId })
  // Audit rows carry the businessId in the `input` object passed to create().
  "src/server/audit.ts:auditLog.create",
  // Reconciliation: rows created or loaded with businessId earlier in the same DB transaction (import, run, match, record, ledger entry).
  "src/server/services/reconciliation.ts:bankStatementImport.update",
  "src/server/services/reconciliation.ts:reconciliationMatch.create",
  "src/server/services/reconciliation.ts:reconciliationMatch.createMany",
  "src/server/services/reconciliation.ts:reconciliationMatch.update",
  "src/server/services/reconciliation.ts:transaction.update",
  "src/server/services/reconciliation.ts:bankStatementRecord.update",
]);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

/** Returns the text of the balanced (...) argument list that starts at the "(" at index `open`. */
function args(src: string, open: number) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "(") depth++;
    else if (src[i] === ")" && --depth === 0) return src.slice(open, i + 1);
  }
  return src.slice(open);
}

/**
 * Scoped when businessId appears in the call itself, or when the call passes a `where` variable
 * (shorthand or spread) whose declaration, the nearest earlier "const where", mentions businessId.
 */
function isScoped(src: string, at: number, a: string) {
  if (/businessId/.test(a)) return true;
  if (/[{,]\s*(\.\.\.)?where\s*[,}]/.test(a) || /\.\.\.where\b/.test(a)) {
    const decl = src.lastIndexOf("const where", at);
    return decl >= 0 && /businessId/.test(src.slice(decl, decl + 600).split(";")[0]);
  }
  return false;
}

describe("tenant isolation (static)", () => {
  const files = ROOTS.flatMap(walk).filter((f) => !f.includes("/seed/"));
  const found: { where: string; scoped: boolean }[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    const re = new RegExp(`prisma\\.(${SCOPED_MODELS.join("|")})\\.(${OPS.join("|")})\\(`, "g");
    for (let m; (m = re.exec(src)); ) {
      const a = args(src, m.index + m[0].length - 1);
      found.push({ where: `${file}:${m[1]}.${m[2]}`, scoped: isScoped(src, m.index, a) });
    }
    // transaction-client calls: tx.model.op(
    const re2 = new RegExp(`\\btx\\.(${SCOPED_MODELS.join("|")})\\.(${OPS.join("|")})\\(`, "g");
    for (let m; (m = re2.exec(src)); ) {
      const a = args(src, m.index + m[0].length - 1);
      found.push({ where: `${file}:${m[1]}.${m[2]}`, scoped: isScoped(src, m.index, a) });
    }
  }

  it("finds the queries it is supposed to check", () => {
    expect(found.length).toBeGreaterThan(80);
  });

  it("every business-data query is scoped by businessId or explicitly allow-listed", () => {
    const unscoped = [...new Set(found.filter((f) => !f.scoped && !ALLOW.has(f.where)).map((f) => f.where))];
    expect(unscoped).toEqual([]);
  });

  it("the allow-list has no stale entries", () => {
    const keys = new Set(found.map((f) => f.where));
    for (const a of ALLOW) expect(keys.has(a)).toBe(true);
  });
});
