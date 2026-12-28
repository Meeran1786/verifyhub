"use client";

import { useTransition } from "react";
import { poolAction } from "@/app/actions";
import { btn } from "@/components/ui";

export function PoolActions({ id, shortlisted, requested }: { id: number; shortlisted: boolean; requested: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={btn.secondary} disabled={pending || shortlisted} onClick={() => start(() => poolAction(id, "shortlist"))}>
        {shortlisted ? "Shortlisted" : "Shortlist"}
      </button>
      <button type="button" className={btn.primary} disabled={pending || requested} onClick={() => start(() => poolAction(id, "request"))}>
        {requested ? "Request sent" : "Request profile"}
      </button>
    </div>
  );
}
