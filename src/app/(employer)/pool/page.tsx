import { requireUser } from "@/lib/auth";
import { searchPool } from "@/lib/repo";
import { getJob, openJobs } from "@/lib/market";
import type { CheckType } from "@/lib/domain";
import { btn, Card, input, label } from "@/components/ui";
import { PoolActions } from "./pool-actions";

const EXP: Record<string, [number, number]> = { "0-5": [0, 5], "5-10": [5, 10], "10+": [10, 60], any: [0, 60] };
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PoolPage({ searchParams }: PageProps<"/pool">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = str(sp.q);
  const city = str(sp.city);
  const exp = str(sp.exp) || "any";
  const availability = str(sp.availability) || "any";
  const notice = str(sp.notice);
  const checks = ([] as string[]).concat(sp.check ?? []) as CheckType[];
  const jobs = openJobs(user.org_id);
  const job = str(sp.job) ? getJob(user.org_id, Number(str(sp.job))) : undefined;
  const [minYears, maxYears] = EXP[exp] ?? EXP.any;
  const results = searchPool(user.org_id, {
    q, city, minYears, maxYears, checks, availability,
    maxNotice: notice === "30" ? 30 : notice === "60" ? 60 : null,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Pre-verified talent pool</h1>
        <p className="mt-1 text-sm text-muted">
          Every profile here opted in to be discovered. Contact details unlock only when the candidate accepts your request.
        </p>
        {job && (
          <p className="mt-2 inline-block rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal-dark">
            Sourcing for {job.title} · <a href={`/jobs/${job.id}`}>back to the job</a>
          </p>
        )}
      </div>

      <form className="space-y-5" role="search">
        <Card className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
          <div>
            <label htmlFor="q" className={label}>Role or skills</label>
            <input id="q" name="q" defaultValue={q} placeholder="e.g. Java, AWS" className={input} />
          </div>
          <div>
            <label htmlFor="city" className={label}>Location</label>
            <input id="city" name="city" defaultValue={city} placeholder="e.g. Bengaluru" className={input} />
          </div>
          <div>
            <label htmlFor="exp" className={label}>Experience</label>
            <select id="exp" name="exp" defaultValue={exp} className={input}>
              <option value="any">Any</option>
              <option value="0-5">0–5 years</option>
              <option value="5-10">5–10 years</option>
              <option value="10+">10+ years</option>
            </select>
          </div>
          <div>
            <label htmlFor="job" className={label}>For job</label>
            <select id="job" name="job" defaultValue={job ? String(job.id) : ""} className={input}>
              <option value="">No job yet</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          </div>
          <button className={btn.primary}>Search</button>
        </Card>

        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <Card className="space-y-5 self-start text-sm">
            <fieldset>
              <legend className="mb-2 font-semibold">Verified checks</legend>
              {(["identity", "employment", "education", "address"] as const).map((k) => (
                <label key={k} className="flex min-h-9 items-center gap-2">
                  <input type="checkbox" name="check" value={k} defaultChecked={checks.includes(k)} className="h-4 w-4 accent-teal" />
                  {k[0].toUpperCase() + k.slice(1)}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-2 font-semibold">Availability</legend>
              {[["active", "Actively looking"], ["open", "Open to offers"], ["any", "Any"]].map(([v, l]) => (
                <label key={v} className="flex min-h-9 items-center gap-2">
                  <input type="radio" name="availability" value={v} defaultChecked={availability === v} className="h-4 w-4 accent-teal" />
                  {l}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-2 font-semibold">Notice period</legend>
              {[["30", "Immediate to 30 days"], ["60", "Up to 60 days"], ["", "Any"]].map(([v, l]) => (
                <label key={v} className="flex min-h-9 items-center gap-2">
                  <input type="radio" name="notice" value={v} defaultChecked={notice === v} className="h-4 w-4 accent-teal" />
                  {l}
                </label>
              ))}
            </fieldset>
            <button className={`${btn.secondary} w-full`}>Apply filters</button>
          </Card>

          <div className="space-y-3">
            <p className="text-sm text-muted">{results.length} {results.length === 1 ? "profile" : "profiles"} · newest verified first</p>
            {results.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-slate-200 font-semibold text-slate-700" aria-hidden="true">{p.label}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{p.title}</h2>
                  <p className="text-sm text-muted">{p.meta}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Verified">
                    {p.badges.map((b) => (
                      <li key={b} className="rounded-full bg-teal-soft px-2.5 py-0.5 text-xs font-semibold text-teal-dark">✓ {b}</li>
                    ))}
                    <li className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{p.avail}</li>
                  </ul>
                </div>
                <PoolActions id={p.id} label={p.label} shortlisted={p.shortlisted} requestStatus={p.requestStatus} jobId={job?.id ?? null} jobTitle={job?.title ?? null} />
              </Card>
            ))}
            <p className="text-xs text-muted">Names stay hidden until the candidate accepts. Each request holds one credit, returned if the candidate declines. A hire from the pool carries a success fee of 4% of first-year CTC.</p>
          </div>
        </div>
      </form>
    </div>
  );
}
