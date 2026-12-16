const statusStyle: Record<string, string> = {
  SUCCESSFUL: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  FAILED: "bg-red-50 text-red-700",
  VOID: "bg-slate-100 text-slate-600",
  REVERSED: "bg-slate-100 text-slate-600",
};
const reconStyle: Record<string, string> = {
  MATCHED: "bg-emerald-50 text-emerald-700",
  UNMATCHED: "bg-slate-100 text-slate-600",
  PARTIALLY_MATCHED: "bg-amber-50 text-amber-700",
  DUPLICATE: "bg-red-50 text-red-700",
  PENDING_REVIEW: "bg-blue-50 text-blue-700",
  DISPUTED: "bg-red-50 text-red-700",
};
const label = (s: string) => s.replaceAll("_", " ").toLowerCase();

export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs ${statusStyle[status] ?? "bg-slate-100"}`}>{label(status)}</span>;
}
export function ReconBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs ${reconStyle[status] ?? "bg-slate-100"}`}>{label(status)}</span>;
}
