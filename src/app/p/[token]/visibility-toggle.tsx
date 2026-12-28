"use client";

import { useOptimistic, useTransition } from "react";
import { setPoolVisible } from "@/app/actions";

export function VisibilityToggle({ token, visible }: { token: string; visible: boolean }) {
  const [on, setOn] = useOptimistic(visible);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby="vis-label"
      onClick={() => start(async () => { setOn(!on); await setPoolVisible(token, !on); })}
      className={`flex min-h-11 items-center gap-2 rounded-full px-1 text-sm font-semibold`}
    >
      <span className={`relative h-7 w-12 rounded-full transition-colors ${on ? "bg-teal" : "bg-slate-300"}`} aria-hidden="true">
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
      {on ? "On" : "Off"}
    </button>
  );
}
