import "server-only";
import { CHECK_TYPES, type CheckType } from "./domain";
import { simulatedProviders, type Provider, type ProviderInput } from "./engine";
import { safeEqual, sign } from "./sign";
import { appUrl } from "./mailer";
import type { DocKind } from "./domain";

/**
 * Picks the provider for each check type. Set VH_PROVIDER_<TYPE>=webhook
 * (for example VH_PROVIDER_IDENTITY=webhook) to hand that check to a real
 * vendor through VH_PROVIDER_WEBHOOK_URL. Everything else stays simulated.
 *
 * Webhook contract
 *   Out:  POST VH_PROVIDER_WEBHOOK_URL with JSON
 *         { case_code, check_type, input, files: [{ kind, url }], callback_url }
 *         Each file url works for 24 hours without a sign-in.
 *         header X-VH-Signature = HMAC-SHA256(body, VH_PROVIDER_WEBHOOK_SECRET), base64url
 *   Back: POST /api/providers/callback with JSON
 *         { case_code, check_type, status: "verified"|"clarification"|"unable", summary }
 *         signed the same way.
 */

export function providerMode(type: CheckType): "simulated" | "webhook" {
  const v = process.env[`VH_PROVIDER_${type.toUpperCase()}`];
  return v === "webhook" && process.env.VH_PROVIDER_WEBHOOK_URL ? "webhook" : "simulated";
}

const webhookProvider: Provider = {
  name: "External provider (webhook)",
  run: () => ({ status: "in_progress", summary: "Sent to provider" }),
};

export function providerFor(type: CheckType): Provider {
  return providerMode(type) === "webhook" ? webhookProvider : simulatedProviders[type];
}

export function webhookSecret(): string {
  const s = process.env.VH_PROVIDER_WEBHOOK_SECRET;
  if (!s) throw new Error("VH_PROVIDER_WEBHOOK_SECRET is not set");
  return s;
}

/** After the case is saved, hand webhook checks to the vendor. Failures are left "in progress" for a retry. */
const FILE_LINK_S = 24 * 3600;

/** A link a provider can use to fetch one uploaded file, valid for 24 hours. */
export function signedFileUrl(id: number, nowS = Math.floor(Date.now() / 1000)): string {
  const exp = nowS + FILE_LINK_S;
  return appUrl(`/files/${id}?exp=${exp}&sig=${sign(`file:${id}:${exp}`, webhookSecret())}`);
}

export function checkFileSignature(id: number, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig || !process.env.VH_PROVIDER_WEBHOOK_SECRET) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sign(`file:${id}:${exp}`, webhookSecret()), sig);
}

export async function dispatchWebhooks(
  caseCode: string, types: CheckType[], input: ProviderInput, docs: { id: number; kind: DocKind }[], callbackUrl: string,
) {
  const url = process.env.VH_PROVIDER_WEBHOOK_URL;
  if (!url) return;
  for (const t of types.filter((x) => providerMode(x) === "webhook")) {
    const files = docs.map((d) => ({ kind: d.kind, url: signedFileUrl(d.id) }));
    const body = JSON.stringify({ case_code: caseCode, check_type: t, input, files, callback_url: callbackUrl });
    try {
      await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-vh-signature": sign(body, webhookSecret()) },
        body,
      });
    } catch (e) {
      console.error(`Provider webhook failed for ${caseCode}/${t}`, e);
    }
  }
}

export function providerSummary() {
  return CHECK_TYPES.map((t) => ({ type: t, mode: providerMode(t), name: providerFor(t).name }));
}
