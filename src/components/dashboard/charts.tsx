"use client";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, LineChart, Line, PieChart, Pie, Cell,
} from "recharts";
import { formatNaira } from "@/lib/format";

const BLUE = "#1e6bff";
const NAVY = "#0a1f44";
const AMBER = "#f59e0b";
const PIE = ["#1e6bff", "#0a1f44", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#64748b"];

const compact = (v: number) => (Math.abs(v) >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}M` : `₦${Math.round(v / 1000)}k`);
const tip = (v: unknown) => formatNaira(Number(v));

type Monthly = { month: string; revenue: number; expenses: number; profit: number }[];

export function RevenueExpenseChart({ data }: { data: Monthly }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis tickFormatter={compact} tickLine={false} axisLine={false} fontSize={12} width={56} />
        <Tooltip formatter={tip} />
        <Legend />
        <Bar dataKey="revenue" name="Revenue" fill={BLUE} radius={[4, 4, 0, 0]} />
        <Bar dataKey="expenses" name="Expenses" fill={AMBER} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ProfitChart({ data }: { data: Monthly }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis tickFormatter={compact} tickLine={false} axisLine={false} fontSize={12} width={56} />
        <Tooltip formatter={tip} />
        <Line type="monotone" dataKey="profit" name="Profit / loss" stroke={NAVY} strokeWidth={2.5} dot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CategoryChart({ data }: { data: { name: string; value: number }[] }) {
  if (data.length === 0) return <p className="py-16 text-center text-sm text-slate-500">No expenses recorded yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
        </Pie>
        <Tooltip formatter={tip} />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
