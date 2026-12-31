"use client";

import { useState, useSyncExternalStore } from "react";
import { btn } from "./ui";

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  // The full address is only known in the browser; the server renders the path.
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const url = `${origin}${path}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="max-w-full truncate rounded-md bg-white px-2 py-1 text-xs">{url}</code>
      <button
        type="button"
        className={btn.secondary}
        onClick={async () => {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy consent link"}
      </button>
      <a href={path} target="_blank" rel="noreferrer" className="text-sm font-semibold">Open as candidate</a>
    </div>
  );
}
