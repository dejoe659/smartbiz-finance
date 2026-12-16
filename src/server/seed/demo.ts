import "server-only";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";

type Chan = "CASH" | "POS" | "BANK_TRANSFER" | "USSD" | "ONLINE" | "OTHER";
type Status = "SUCCESSFUL" | "PENDING" | "FAILED" | "VOID" | "REVERSED";
type Recon = "MATCHED" | "UNMATCHED" | "PARTIALLY_MATCHED" | "DUPLICATE" | "PENDING_REVIEW" | "DISPUTED";

const BIZ = "demo_biz";
export const DEMO_PASSWORD = "Demo@2026!";

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

type TxRow = {
  id: string; businessId: string; type: "INCOME" | "EXPENSE"; reference: string; amount: number; channel: Chan;
  status: Status; reconStatus: Recon; description: string; transactionDate: Date;
  paymentId?: string; incomeId?: string; expenseId?: string; recordedById: string;
};

/** Realistic demo data for a small provisions shop in Nsukka. Idempotent: does nothing if it already exists. */
export async function seedDemo() {
  if (await prisma.business.findUnique({ where: { id: BIZ } })) return { seeded: false, message: "Demo data already exists." };

  const NOW = Date.now();
  const rand = rng(20261216);
  const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const money = (min: number, max: number) => Math.round((min + rand() * (max - min)) / 50) * 50;
  const ago = (days: number) => new Date(NOW - days * 864e5 - Math.floor(rand() * 6 * 36e5));
  const ymd = (d: Date) => d.toISOString().slice(0, 10).replaceAll("-", "");
  const pad = (n: number, w = 4) => String(n).padStart(w, "0");

  const hash = await (await auth.$context).password.hash(DEMO_PASSWORD);

  const users = [
    { id: "demo_owner", name: "Ngozi Okafor", email: "demo.owner@example.com", role: "OWNER" as const },
    { id: "demo_acct", name: "Chika Eze", email: "demo.accountant@example.com", role: "ACCOUNTANT" as const },
    { id: "demo_cashier", name: "Emeka Nnamani", email: "demo.cashier@example.com", role: "CASHIER" as const },
  ];

  const customers = [
    "Chinedu Okeke", "Amaka Eze", "Obinna Nwosu", "Ifeoma Agu", "Uchenna Ibe", "UNN Staff Club Canteen", "Emeka Ugwu", "Blessing Nnaji",
  ].map((name, i) => ({ id: `demo_cust_${i + 1}`, businessId: BIZ, name, phone: `0803${pad(1200000 + i * 4711, 7)}`, address: "Nsukka, Enugu State" }));

  const suppliers = [
    "Nsukka Wholesale Depot", "Enugu Beverages Ltd", "Ibagwa Farms", "Peace Packaging Nigeria",
  ].map((name, i) => ({ id: `demo_sup_${i + 1}`, businessId: BIZ, name, phone: `0802${pad(5600000 + i * 3917, 7)}`, address: "Enugu State" }));

  const products = [
    ["Rice (50kg bag)", 78000], ["Vegetable oil (25L)", 62000], ["Indomie carton", 9500], ["Peak milk carton", 31000],
    ["Garri (100kg)", 42000], ["Bottled water pack", 2800], ["Detergent carton", 18500], ["Sugar (50kg)", 69000],
  ].map(([name, price], i) => ({ id: `demo_prod_${i + 1}`, businessId: BIZ, name: name as string, unitPrice: price as number }));

  const cats = ["Rent", "Salaries", "Transport", "Utilities", "Stock Purchase", "Marketing", "Other"].map((name) => ({ id: `demo_cat_${name.toLowerCase().replace(" ", "_")}`, businessId: BIZ, name }));
  const catId = (n: string) => cats.find((c) => c.name === n)!.id;

  const incomes: { id: string; businessId: string; customerId: string | null; category: string; amount: number; receivedAt: Date; description: string }[] = [];
  const expenses: { id: string; businessId: string; categoryId: string; supplierId: string | null; amount: number; channel: Chan; spentAt: Date; description: string }[] = [];
  const payments: { id: string; businessId: string; customerId: string; invoiceId: string; reference: string; amount: number; channel: Chan; status: Status; payerName: string; paidAt: Date; description: string; recordedById: string }[] = [];
  const txs: TxRow[] = [];

  const refFor = (c: Chan, n: number, d: Date) =>
    c === "CASH" ? `CSH-${ymd(d)}-${pad(n)}` :
    c === "BANK_TRANSFER" ? `NIP/${ymd(d)}/${100000 + n * 7919}` :
    c === "POS" ? `POS-RRN${612000000000 + n * 131}` :
    c === "USSD" ? `USSD-GTB-${880000 + n * 37}` : `PSTK-${ymd(d)}-${n}`;

  // ---- Sales (income) ----
  const chanPool: Chan[] = ["CASH", "CASH", "CASH", "CASH", "CASH", "CASH", "CASH", "CASH", "POS", "POS", "POS", "POS", "POS", "BANK_TRANSFER", "BANK_TRANSFER", "BANK_TRANSFER", "BANK_TRANSFER", "USSD", "USSD", "ONLINE"];
  const saleCats = ["Provisions", "Beverages", "Toiletries", "Grains and Foodstuff"];
  for (let i = 1; i <= 150; i++) {
    const days = 1 + Math.floor(rand() * 180);
    const date = ago(days);
    const channel = pick(chanPool);
    const amount = money(2000, channel === "CASH" ? 40000 : 90000);
    const customerId = rand() < 0.5 ? pick(customers).id : null;
    const status: Status = channel === "POS" && rand() < 0.07 ? "FAILED" : channel === "BANK_TRANSFER" && days <= 2 ? "PENDING" : "SUCCESSFUL";
    const category = pick(saleCats);
    incomes.push({ id: `demo_inc_${i}`, businessId: BIZ, customerId, category, amount, receivedAt: date, description: `${category} sale` });
    txs.push({
      id: `demo_tx_inc_${i}`, businessId: BIZ, type: "INCOME", reference: refFor(channel, i, date), amount, channel, status,
      reconStatus: "UNMATCHED", description: `${category} sale`, transactionDate: date, incomeId: `demo_inc_${i}`,
      recordedById: channel === "CASH" ? "demo_cashier" : "demo_acct",
    });
  }

  // ---- Invoices and their payments ----
  const plan: { ago: number; state: "PAID" | "PARTIAL" | "OVERDUE" | "UNPAID" }[] = [
    { ago: 170, state: "PAID" }, { ago: 155, state: "PAID" }, { ago: 140, state: "PAID" }, { ago: 120, state: "PAID" },
    { ago: 100, state: "PAID" }, { ago: 85, state: "PAID" }, { ago: 70, state: "PARTIAL" }, { ago: 55, state: "PARTIAL" },
    { ago: 48, state: "OVERDUE" }, { ago: 40, state: "OVERDUE" }, { ago: 9, state: "UNPAID" }, { ago: 3, state: "UNPAID" },
  ];
  const invoices: { id: string; businessId: string; customerId: string; invoiceNumber: string; status: "PAID" | "PARTIALLY_PAID" | "UNPAID" | "OVERDUE"; issueDate: Date; dueDate: Date; subtotal: number; taxAmount: number; total: number; amountPaid: number }[] = [];
  const items: { id: string; invoiceId: string; productId: string; description: string; quantity: number; unitPrice: number; lineTotal: number }[] = [];
  plan.forEach((p, idx) => {
    const n = idx + 1;
    const id = `demo_inv_${n}`;
    const customer = customers[idx % customers.length];
    const issue = ago(p.ago);
    const due = new Date(issue.getTime() + 14 * 864e5);
    let subtotal = 0;
    const lineCount = 2 + Math.floor(rand() * 2);
    for (let l = 0; l < lineCount; l++) {
      const prod = pick(products);
      const qty = 1 + Math.floor(rand() * 5);
      const lineTotal = qty * prod.unitPrice;
      subtotal += lineTotal;
      items.push({ id: `demo_item_${n}_${l}`, invoiceId: id, productId: prod.id, description: prod.name, quantity: qty, unitPrice: prod.unitPrice, lineTotal });
    }
    const tax = Math.round(subtotal * 0.075 * 100) / 100; // 7.5% VAT
    const total = subtotal + tax;
    const paid = p.state === "PAID" ? total : p.state === "PARTIAL" ? Math.round((total * 0.5) / 50) * 50 : 0;
    invoices.push({
      id, businessId: BIZ, customerId: customer.id, invoiceNumber: `INV-2026-${pad(n)}`,
      status: p.state === "PAID" ? "PAID" : p.state === "PARTIAL" ? "PARTIALLY_PAID" : p.state === "OVERDUE" ? "OVERDUE" : "UNPAID",
      issueDate: issue, dueDate: due, subtotal, taxAmount: tax, total, amountPaid: paid,
    });
    if (paid > 0) {
      const channel: Chan = pick(["BANK_TRANSFER", "BANK_TRANSFER", "POS", "CASH"] as const);
      const paidAt = new Date(issue.getTime() + 4 * 864e5);
      const ref = channel === "CASH" ? `CSH-INV${pad(n)}-1` : channel === "POS" ? `POS-RRN${700000000000 + n * 173}` : `NIP/${ymd(paidAt)}/${400000 + n * 6113}`;
      payments.push({ id: `demo_pay_${n}`, businessId: BIZ, customerId: customer.id, invoiceId: id, reference: ref, amount: paid, channel, status: "SUCCESSFUL", payerName: customer.name, paidAt, description: `Payment for INV-2026-${pad(n)}`, recordedById: "demo_acct" });
      txs.push({ id: `demo_tx_pay_${n}`, businessId: BIZ, type: "INCOME", reference: ref, amount: paid, channel, status: "SUCCESSFUL", reconStatus: "UNMATCHED", description: `Payment for INV-2026-${pad(n)}`, transactionDate: paidAt, paymentId: `demo_pay_${n}`, recordedById: "demo_acct" });
    }
  });

  // ---- Expenses ----
  let e = 0;
  const addExpense = (category: string, amount: number, channel: Chan, days: number, description: string, supplierId: string | null = null) => {
    e++;
    const date = ago(days);
    expenses.push({ id: `demo_exp_${e}`, businessId: BIZ, categoryId: catId(category), supplierId, amount, channel, spentAt: date, description });
    txs.push({ id: `demo_tx_exp_${e}`, businessId: BIZ, type: "EXPENSE", reference: `EXP-${ymd(date)}-${pad(e)}`, amount, channel, status: "SUCCESSFUL", reconStatus: "UNMATCHED", description, transactionDate: date, expenseId: `demo_exp_${e}`, recordedById: "demo_acct" });
  };
  for (let m = 0; m < 6; m++) {
    addExpense("Rent", 120000, "BANK_TRANSFER", m * 30 + 12, "Shop rent, Ogige Market");
    addExpense("Salaries", 150000, "BANK_TRANSFER", m * 30 + 3, "Staff salaries");
    addExpense("Utilities", money(18000, 32000), "CASH", m * 30 + 8, "Electricity and generator fuel");
    addExpense("Transport", money(8000, 16000), "CASH", m * 30 + 15, "Goods transport from Enugu");
    addExpense("Stock Purchase", money(220000, 340000), "BANK_TRANSFER", m * 30 + 20, "Restocking from wholesaler", pick(suppliers).id);
    addExpense("Stock Purchase", money(180000, 300000), "BANK_TRANSFER", m * 30 + 5, "Restocking beverages and foodstuff", pick(suppliers).id);
  }
  addExpense("Marketing", 15000, "POS", 60, "Flyers and radio announcement");
  addExpense("Marketing", 12000, "CASH", 25, "Banner for festive season");
  addExpense("Other", 5000, "CASH", 11, "Shop cleaning supplies");

  // ---- Reconciliation scenarios (bank statement vs. books) ----
  const stmt: { id: string; reference: string; amount: number; narration: string; payerName: string; valueDate: Date; status: Recon; rowHash: string }[] = [];
  const matches: { id: string; transactionId: string | null; recordId: string; status: Recon; confidence: number; matchedAmount: number; reasons: string; decisionNote?: string }[] = [];
  const candidates = txs.filter((t) => t.type === "INCOME" && t.channel !== "CASH" && t.status === "SUCCESSFUL" && NOW - t.transactionDate.getTime() > 20 * 864e5)
    .sort((a, b) => a.transactionDate.getTime() - b.transactionDate.getTime());
  const special = new Map<number, Recon>([[0, "PARTIALLY_MATCHED"], [1, "PENDING_REVIEW"], [2, "PENDING_REVIEW"], [3, "DISPUTED"], [4, "MATCHED"]]);
  let r = 0;
  candidates.forEach((t, k) => {
    const kind: Recon = special.get(k) ?? "MATCHED";
    r++;
    const recId = `demo_rec_row_${r}`;
    const payer = pick(customers).name;
    let amount = t.amount;
    let reference = t.reference;
    if (kind === "PARTIALLY_MATCHED") amount = t.amount - 1500;
    if (kind === "PENDING_REVIEW") reference = `FT${26000000 + r * 91}`;
    t.reconStatus = kind;
    stmt.push({ id: recId, reference, amount, narration: `TRF FROM ${payer.toUpperCase()}`, payerName: payer, valueDate: t.transactionDate, status: kind, rowHash: `demo-row-${r}` });
    matches.push({
      id: `demo_match_${r}`, transactionId: t.id, recordId: recId,
      status: kind === "MATCHED" ? "MATCHED" : kind === "PARTIALLY_MATCHED" ? "PENDING_REVIEW" : kind,
      confidence: kind === "MATCHED" ? 100 : kind === "PARTIALLY_MATCHED" ? 78 : kind === "PENDING_REVIEW" ? 82 : 60,
      matchedAmount: amount,
      reasons: kind === "MATCHED" ? "Reference, amount and date match" : kind === "PARTIALLY_MATCHED" ? "Reference matches; statement amount is NGN 1,500 less" : kind === "PENDING_REVIEW" ? "Amount and date match; reference differs" : "Payer name differs from customer on record",
      decisionNote: kind === "DISPUTED" ? "Marked disputed pending confirmation with the customer." : undefined,
    });
  });
  // Duplicate entry in the books (same payment recorded twice)
  const original = candidates[4];
  if (original) {
    txs.push({ ...original, id: "demo_tx_dup_1", reference: `${original.reference}-B`, reconStatus: "DUPLICATE", description: `${original.description} (possible duplicate)`, incomeId: undefined, paymentId: undefined });
  }
  // Duplicate row on the bank statement
  if (stmt[4]) { r++; stmt.push({ ...stmt[4], id: `demo_rec_row_${r}`, status: "DUPLICATE", rowHash: `demo-row-${r}` }); }
  // Money that arrived at the bank but is not in the books
  [[25000, "ZENITH MOBILE"], [62500, "TRF FROM UNKNOWN PAYER"], [18000, "USSD *737# CREDIT"]].forEach(([amt, nar], i) => {
    r++;
    stmt.push({ id: `demo_rec_row_${r}`, reference: `NIP/${ymd(ago(30 + i * 7))}/${900000 + i * 313}`, amount: amt as number, narration: nar as string, payerName: "Unknown", valueDate: ago(30 + i * 7), status: "UNMATCHED", rowHash: `demo-row-${r}` });
  });

  const matched = matches.filter((m) => m.status === "MATCHED").length;
  const notifications = [
    { id: "demo_notif_1", type: "UNMATCHED_PAYMENT" as const, title: "Unmatched bank credits", message: "3 credits on your GTBank statement are not in your records." },
    { id: "demo_notif_2", type: "DUPLICATE_TRANSACTION" as const, title: "Possible duplicate payment", message: "A payment appears to have been recorded twice. Please review." },
    { id: "demo_notif_3", type: "OVERDUE_INVOICE" as const, title: "Overdue invoices", message: "INV-2026-0009 and INV-2026-0010 are past their due date." },
    { id: "demo_notif_4", type: "PENDING_PAYMENT" as const, title: "Pending transfers", message: "Some bank transfers are still pending confirmation." },
  ].map((n) => ({ ...n, businessId: BIZ, userId: "demo_owner" }));

  await prisma.$transaction([
    prisma.user.createMany({ data: users.map((u) => ({ id: u.id, name: u.name, email: u.email, emailVerified: true })) }),
    prisma.account.createMany({ data: users.map((u) => ({ id: `${u.id}_acc`, accountId: u.id, providerId: "credential", userId: u.id, password: hash })) }),
    prisma.business.create({ data: { id: BIZ, name: "Mama Ngozi Provisions", category: "Retail", address: "Ogige Market Road, Nsukka, Enugu State", phone: "08031234567", email: "mamangozi@example.com" } }),
    prisma.businessMembership.createMany({ data: users.map((u) => ({ id: `${u.id}_mem`, userId: u.id, businessId: BIZ, role: u.role })) }),
    prisma.expenseCategory.createMany({ data: cats }),
    prisma.customer.createMany({ data: customers }),
    prisma.supplier.createMany({ data: suppliers }),
    prisma.product.createMany({ data: products }),
    prisma.invoice.createMany({ data: invoices }),
    prisma.invoiceItem.createMany({ data: items }),
    prisma.payment.createMany({ data: payments }),
    prisma.income.createMany({ data: incomes }),
    prisma.expense.createMany({ data: expenses }),
    prisma.transaction.createMany({ data: txs }),
    prisma.bankStatementImport.create({ data: { id: "demo_imp_1", businessId: BIZ, fileName: "GTBank_Statement_Jul-Dec_2026.csv", bankName: "GTBank", status: "COMPLETED", rowCount: stmt.length, importedById: "demo_acct" } }),
    prisma.bankStatementRecord.createMany({ data: stmt.map((s) => ({ ...s, businessId: BIZ, importId: "demo_imp_1" })) }),
    prisma.reconciliation.create({ data: { id: "demo_recon_1", businessId: BIZ, importId: "demo_imp_1", runById: "demo_acct", totalRecords: stmt.length, matchedCount: matched, unmatchedCount: stmt.filter((s) => s.status === "UNMATCHED").length, notes: "Demo reconciliation run" } }),
    prisma.reconciliationMatch.createMany({ data: matches.map((m) => ({ ...m, reconciliationId: "demo_recon_1" })) }),
    prisma.notification.createMany({ data: notifications }),
  ]);

  return {
    seeded: true,
    business: "Mama Ngozi Provisions",
    logins: users.map((u) => ({ role: u.role, email: u.email })),
    password: DEMO_PASSWORD,
    counts: { transactions: txs.length, invoices: invoices.length, statementRows: stmt.length, matches: matches.length },
  };
}
