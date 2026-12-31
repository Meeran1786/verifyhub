"use client";

import { useRef, useState, useTransition } from "react";
import { requestProfile, shortlist } from "@/app/employer-actions";
import { btn, input, label } from "@/components/ui";

export function PoolActions({
  id, label: who, shortlisted, requestStatus, jobId, jobTitle,
}: { id: number; label: string; shortlisted: boolean; requestStatus: string | null; jobId: number | null; jobTitle: string | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState("");

  if (requestStatus === "accepted") {
    return <a href={`/talent/${id}`} className={`${btn.primary} no-underline hover:text-white`}>View profile</a>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn.secondary} disabled={pending || shortlisted} onClick={() => start(() => shortlist(id, jobId))}>
        {shortlisted ? "Shortlisted" : "Shortlist"}
      </button>
      <button type="button" className={btn.primary} disabled={pending || requestStatus !== null} onClick={() => ref.current?.showModal()}>
        {requestStatus === "pending" ? "Request sent" : requestStatus === "declined" ? "Declined" : "Request profile"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
      <dialog ref={ref} aria-labelledby={`req-${id}`} className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-navy/50">
        {/* Not a <form>: this sits inside the search form. */}
        <div className="space-y-4 p-6">
          <h2 id={`req-${id}`} className="text-lg font-bold">Ask {who} to share their profile</h2>
          <p className="text-sm text-muted">
            {jobTitle ? `For ${jobTitle}. ` : ""}They get an email and decide. If they accept, you see their name, email and phone.
            This holds one credit, which comes back if they decline.
          </p>
          <div>
            <label htmlFor={`msg-${id}`} className={label}>Note to the candidate (optional)</label>
            <textarea id={`msg-${id}`} rows={3} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} className={`${input} py-2`}
              placeholder="e.g. We're hiring a backend lead for our payments team, hybrid in Bengaluru." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn.secondary} onClick={() => ref.current?.close()}>Cancel</button>
            <button
              type="button"
              disabled={pending}
              className={btn.primary}
              onClick={() =>
                start(async () => {
                  const r = await requestProfile(id, jobId, msg);
                  setError(r.error ?? null);
                  ref.current?.close();
                })
              }
            >
              {pending ? "Sending…" : "Send request"}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
