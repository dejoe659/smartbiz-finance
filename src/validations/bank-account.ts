import { z } from "zod";

/** Common Nigerian banks and payment providers. The list is a convenience; "Other" lets the owner type any name. */
export const BANKS = [
  "Access Bank", "Citibank", "Ecobank", "Fidelity Bank", "First Bank", "First City Monument Bank (FCMB)", "Globus Bank",
  "Guaranty Trust Bank (GTBank)", "Heritage Bank", "Keystone Bank", "Kuda Bank", "Moniepoint", "OPay", "PalmPay",
  "Polaris Bank", "Providus Bank", "Stanbic IBTC", "Standard Chartered", "Sterling Bank", "SunTrust Bank",
  "Union Bank", "United Bank for Africa (UBA)", "Unity Bank", "VFD Microfinance Bank", "Wema Bank", "Zenith Bank",
] as const;

export const bankAccountSchema = z.object({
  bankName: z.string().trim().min(2, "Enter the bank name").max(60, "Bank name is too long"),
  accountName: z.string().trim().min(2, "Enter the account name").max(80, "Account name is too long"),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account numbers have exactly 10 digits"),
  nickname: z.string().trim().max(40, "Nickname is too long").optional(),
});
export type BankAccountInput = z.infer<typeof bankAccountSchema>;

/** Shows only the last four digits, e.g. ******1234. */
export function maskAccountNumber(n: string) {
  return n.length <= 4 ? n : `${"*".repeat(n.length - 4)}${n.slice(-4)}`;
}

export function bankAccountLabel(a: { bankName: string; nickname?: string | null; accountNumber: string }) {
  return `${a.nickname || a.bankName} · ${maskAccountNumber(a.accountNumber)}`;
}
