import type { ReactNode } from "react";
import type { CheckStatus } from "@/lib/domain";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-teal px-4 min-h-11 text-sm font-semibold text-white hover:bg-teal-dark disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 min-h-11 text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-50",
  ghost: "inline-flex items-center justify-center gap-2 rounded-lg px-3 min-h-11 text-sm font-semibold text-teal hover:bg-teal-soft",
};

export const input =
  "w-full rounded-lg border border-line bg-white px-3 min-h-11 text-sm text-ink placeholder:text-slate-400 focus:border-teal focus:outline-none";

export const label = "block text-sm font-medium text-ink mb-1";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold ${light ? "text-white" : "text-ink"}`}>
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <rect width="24" height="24" rx="6" fill="#0F766E" />
        <path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      VerifyHire
    </span>
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-xl border border-line bg-white p-5 ${className}`}>{children}</section>;
}

const PILL: Record<string, string> = {
  verified: "bg-teal-soft text-teal-dark",
  clarification: "bg-amber-soft text-amber",
  unable: "bg-red-50 text-danger",
  in_progress: "bg-blue-50 text-blue-800",
  pending: "bg-slate-100 text-slate-700",
};

export function Pill({ tone, children }: { tone: keyof typeof PILL | string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${PILL[tone] ?? PILL.pending}`}>
      {children}
    </span>
  );
}

export function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "verified")
    return (
      <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-soft" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#0F766E" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    );
  if (status === "clarification")
    return (
      <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-soft" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" stroke="#B45309" strokeWidth="2.6" fill="none" strokeLinecap="round" /></svg>
      </span>
    );
  if (status === "unable")
    return (
      <span className="grid h-8 w-8 place-items-center rounded-full bg-red-50" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" stroke="#B91C1C" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>
      </span>
    );
  return (
    <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" stroke="#64748B" strokeWidth="2.2" fill="none" /><path d="M12 8.5V12l2.5 1.5" stroke="#64748B" strokeWidth="2.2" fill="none" strokeLinecap="round" /></svg>
    </span>
  );
}

export function Avatar({ text, size = 56, onDark = false }: { text: string; size?: number; onDark?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${onDark ? "bg-teal" : "bg-navy"}`}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden="true"
    >
      {text}
    </span>
  );
}
