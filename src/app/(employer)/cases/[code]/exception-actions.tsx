"use client";

import { useTransition } from "react";
import { requestClarification, resolveException, sendReminder } from "@/app/actions";
import type { CaseException } from "@/lib/repo";
import { btn } from "@/components/ui";

export function ExceptionActions({ code, exception: e }: { code: string; exception: CaseException }) {
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <a href="#evidence" className={`${btn.secondary} no-underline hover:text-ink`}
        onClick={(ev) => { ev.preventDefault(); document.getElementById("evidence")?.scrollIntoView({ behavior: "smooth" }); }}>
        View evidence
      </a>
      {e.status === "open" && (
        <button className={btn.primary} disabled={pending} onClick={() => start(() => requestClarification(code, e.id))}>
          Ask candidate
        </button>
      )}
      {e.status === "awaiting_candidate" && (
        <button className={btn.primary} disabled={pending} onClick={() => start(() => sendReminder(code, e.id))}>
          {pending ? "Sending…" : "Send reminder"}
        </button>
      )}
      {(e.status === "responded" || e.status === "awaiting_candidate") && (
        <button className={btn.ghost} disabled={pending} onClick={() => start(() => resolveException(code, e.id))}>
          Mark reviewed
        </button>
      )}
    </div>
  );
}
