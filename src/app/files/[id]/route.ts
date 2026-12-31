import { currentCandidateId, currentUser } from "@/lib/auth";
import { getDocument } from "@/lib/repo";
import { readUpload } from "@/lib/storage";
import { checkFileSignature } from "@/lib/providers";

// An uploaded document. Only the employer who ran the case, or the candidate
// who uploaded it, can open it, plus a provider holding a signed link.
export async function GET(req: Request, ctx: RouteContext<"/files/[id]">) {
  const { id } = await ctx.params;
  const doc = getDocument(Number(id));
  if (!doc) return new Response("Not found", { status: 404 });
  const user = await currentUser();
  const cand = await currentCandidateId();
  const q = new URL(req.url).searchParams;
  const signed = checkFileSignature(doc.id, q.get("exp"), q.get("sig"));
  if (!signed && user?.org_id !== doc.org_id && cand !== doc.candidate_id) return new Response("Not found", { status: 404 });
  const bytes = readUpload(doc.storage_key);
  if (!bytes) return new Response("This file has been deleted.", { status: 410 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": doc.mime,
      "content-disposition": `inline; filename="${doc.filename.replace(/"/g, "")}"`,
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      "cache-control": "private, no-store",
    },
  });
}
