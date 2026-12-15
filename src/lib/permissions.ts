export type AppRole = "OWNER" | "ACCOUNTANT" | "CASHIER";

export type Permission =
  | "business:manage" | "members:manage"
  | "transactions:view" | "transactions:record" | "transactions:void"
  | "income:manage" | "expenses:manage"
  | "reconciliation:run" | "reconciliation:approve"
  | "reports:view" | "customers:manage" | "invoices:manage";

const all: Permission[] = [
  "business:manage", "members:manage", "transactions:view", "transactions:record", "transactions:void",
  "income:manage", "expenses:manage", "reconciliation:run", "reconciliation:approve",
  "reports:view", "customers:manage", "invoices:manage",
];

export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  OWNER: all,
  ACCOUNTANT: all.filter((p) => p !== "business:manage" && p !== "members:manage"),
  CASHIER: ["transactions:view", "transactions:record", "customers:manage", "invoices:manage"],
};

export function can(role: AppRole, permission: Permission) {
  return ROLE_PERMISSIONS[role].includes(permission);
}
