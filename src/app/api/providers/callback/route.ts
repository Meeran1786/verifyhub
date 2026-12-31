import { CHECK_TYPES } from "@/lib/domain";
import { applyProviderResult, caseRequesterEmail, getCaseForCode } from "@/lib/repo";
import { sendEmail } from "@/lib/mailer";
import { emails } from "@/lib/emails";
import { webhookSecret } from "@/lib/providers";
import { safeEqual, sign } from "@/lib/sign";
import { z } from "zod";

// Real verification vendors report results here. See src/lib/providers.ts.
const Body = z.object({
  case_code: z.string().regex(/^VH-\d+$/),
  check_type: z.enum(CHECK_TYPES),
  status: z.enum(["verified", "clarification", "unable"]),
  summary: z.string().max(200),
});

export async function POST(req: Request) {
  let secret: string;
  try {
    secret = webhookSecret();
  } catch {
    return Response.json({ error: "Provider callbacks are not configured" }, { status: 503 });
  }
  const raw = await req.text();
  const sig = req.headers.get("x-vh-signature") ?? "";
  if (!safeEqual(sign(raw, secret), sig)) return Response.json({ error: "Bad signature" }, { status: 401 });
  let parsed;
  try {
    parsed = Body.safeParse(JSON.parse(raw));
  } catch {
    return Response.json({ error: "Body is not JSON" }, { status: 400 });
  }
  if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });
  const b = parsed.data;
  const ok = applyProviderResult(b.case_code, b.check_type, b.status, b.summary);
  if (!ok) return Response.json({ error: "No such check waiting on a result" }, { status: 409 });
  // When the last check comes back, tell the HR user who opened the case.
  const c = getCaseForCode(b.case_code);
  const hr = c && caseRequesterEmail(c.id);
  if (c && hr && (c.status === "ready" || c.status === "needs_review")) {
    await sendEmail(emails.caseReady({ to: hr, candidate: c.candidate_name, code: c.code, review: c.status === "needs_review" }));
  }
  return Response.json({ ok: true });
}
