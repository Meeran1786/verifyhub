"use client";

import { useTransition } from "react";
import { answerProfileRequest } from "@/app/candidate-actions";
import { btn } from "@/components/ui";

export function RequestButtons({ token, requestId }: { token: string; requestId: number }) {
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <button type="button" disabled={pending} className={btn.primary} onClick={() => start(() => answerProfileRequest(token, requestId, true))}>
        Accept and share
      </button>
      <button type="button" disabled={pending} className={btn.secondary} onClick={() => start(() => answerProfileRequest(token, requestId, false))}>
        Decline
      </button>
    </div>
  );
}
