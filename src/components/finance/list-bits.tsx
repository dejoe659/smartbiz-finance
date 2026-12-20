import Link from "next/link";

export function DateFilter({ action, from, to, category, categories }: { action: string; from: string; to: string; category: string; categories?: { value: string; label: string }[] }) {
  const cls = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <label className="text-xs text-slate-500">From<input type="date" name="from" defaultValue={from} className={`${cls} mt-1 block`} /></label>
      <label className="text-xs text-slate-500">To<input type="date" name="to" defaultValue={to} className={`${cls} mt-1 block`} /></label>
      {categories && (
        <label className="text-xs text-slate-500">Category
          <select name="category" defaultValue={category} className={`${cls} mt-1 block`}>
            <option value="">All</option>{categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
      )}
      <button className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white">Filter</button>
      <Link href={action} className="py-2 text-sm text-slate-500 hover:underline">Clear</Link>
    </form>
  );
}

export function Pager({ base, page, pages }: { base: URLSearchParams; page: number; pages: number }) {
  if (pages <= 1) return null;
  const link = (p: number) => { const q = new URLSearchParams(base); q.set("page", String(p)); return `?${q}`; };
  return (
    <div className="flex items-center gap-3 text-sm">
      {page > 1 && <Link className="text-electric" href={link(page - 1)}>Previous</Link>}
      <span className="text-slate-500">Page {page} of {pages}</span>
      {page < pages && <Link className="text-electric" href={link(page + 1)}>Next</Link>}
    </div>
  );
}
