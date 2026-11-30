import type { ReactNode } from "react";
import type { OutletStatus, SfaAmount } from "@/types/sfa";

export const sfaInput = "min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
export const sfaButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
export const sfaPrimary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50";

export function SfaField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-700">{label}{children}</label>;
}

export function SfaError({ message }: { message: string }) {
  return message ? <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{message}</p> : null;
}

export function SfaStatus({ status }: { status: OutletStatus | null }) {
  if (!status) return null;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${status === "PENDING" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>
    {status === "PENDING" ? "Tasdiqlanmagan" : "Faol"}
  </span>;
}

export function SfaAmounts({ amounts }: { amounts: SfaAmount[] }) {
  return amounts.length ? <ul className="text-sm tabular-nums">
    {amounts.map(({ amount, currency }) => <li key={currency}>{amount} {currency}</li>)}
  </ul> : <span>—</span>;
}
