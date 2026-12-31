import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { UPLOAD_DIR } from "./db";
import { MAX_UPLOAD_BYTES, sniffMime } from "./domain";

/**
 * Uploaded files live on local disk under data/uploads, named by a random
 * key, never by the uploaded name. Swap this file for S3 or similar when the
 * app moves to hosting; nothing else touches the disk.
 */

export class UploadError extends Error {}

export type Stored = { key: string; mime: string; size: number; sha256: string; filename: string };

export async function storeUpload(file: File): Promise<Stored> {
  if (file.size === 0) throw new UploadError(`${file.name || "A file"} is empty`);
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(`${file.name} is larger than 5 MB`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes.subarray(0, 16));
  if (!mime) throw new UploadError(`${file.name} isn't a JPG, PNG, WebP or PDF`);
  const key = randomBytes(18).toString("base64url");
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, key), bytes, { mode: 0o600 });
  return {
    key,
    mime,
    size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    filename: (file.name || "upload").replace(/[^\w.\- ]+/g, "_").slice(0, 120),
  };
}

export function readUpload(key: string): Buffer | null {
  if (!/^[\w-]+$/.test(key)) return null;
  try {
    return fs.readFileSync(path.join(UPLOAD_DIR, key));
  } catch {
    return null;
  }
}

export function deleteUpload(key: string) {
  if (!/^[\w-]+$/.test(key)) return;
  fs.rmSync(path.join(UPLOAD_DIR, key), { force: true });
}
