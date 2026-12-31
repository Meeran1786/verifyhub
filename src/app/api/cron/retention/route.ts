import { purgeExpired } from "@/lib/candidates";
import { safeEqual } from "@/lib/sign";

// Deletes personal data past its retention period. Also runs hourly inside
// the server (src/instrumentation.ts); this is for an external scheduler.
export async function POST(req: Request) {
  const secret = process.env.VH_CRON_SECRET;
  if (!secret) return Response.json({ error: "VH_CRON_SECRET is not set" }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ purged: purgeExpired() });
}
