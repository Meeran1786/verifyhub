import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-sm text-muted">The link may have expired or been typed incorrectly.</p>
        <Link href="/" className="mt-4 inline-block font-semibold">Go to VerifyHire</Link>
      </div>
    </main>
  );
}
