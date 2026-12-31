// Deletes personal data past its retention period, once at start-up and then hourly.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VH_RETENTION_TIMER === "0") return;
  const { purgeExpired } = await import("./lib/candidates");
  const run = () => {
    try {
      const n = purgeExpired();
      if (n) console.log(`Retention: deleted personal data on ${n} case(s)`);
    } catch (e) {
      console.error("Retention run failed", e);
    }
  };
  run();
  setInterval(run, 60 * 60 * 1000).unref();
}
