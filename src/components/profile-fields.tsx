import { input, label } from "./ui";

type P = {
  name?: string | null; phone?: string | null; headline?: string | null; city?: string | null; years_exp?: number | null;
  skills?: string | null; notice_days?: number | null; availability?: string | null;
};

/** Candidate profile fields, shared by sign-up and the passport editor. */
export function ProfileFields({ p = {} }: { p?: P }) {
  return (
    <>
      <div>
        <label htmlFor="name" className={label}>Full name (as on your ID)</label>
        <input id="name" name="name" required defaultValue={p.name ?? ""} autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="phone" className={label}>Mobile (optional, shared only when you accept a request)</label>
        <input id="phone" name="phone" type="tel" defaultValue={p.phone ?? ""} autoComplete="tel" className={input} />
      </div>
      <div>
        <label htmlFor="headline" className={label}>Current role</label>
        <input id="headline" name="headline" required defaultValue={p.headline ?? ""} placeholder="e.g. Backend Engineer, Delivery Partner" className={input} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="city" className={label}>City</label>
          <input id="city" name="city" required defaultValue={p.city ?? ""} className={input} />
        </div>
        <div>
          <label htmlFor="years" className={label}>Years of experience</label>
          <input id="years" name="years" type="number" inputMode="numeric" min={0} max={50} required defaultValue={p.years_exp ?? ""} className={input} />
        </div>
      </div>
      <div>
        <label htmlFor="skills" className={label}>Key skills</label>
        <input id="skills" name="skills" required defaultValue={p.skills ?? ""} placeholder="e.g. Java, Spring Boot, AWS" className={input} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="noticeDays" className={label}>Notice period</label>
          <select id="noticeDays" name="noticeDays" defaultValue={String(p.notice_days ?? 30)} className={input}>
            <option value="0">Immediate</option>
            <option value="15">15 days</option>
            <option value="30">30 days</option>
            <option value="60">60 days</option>
            <option value="90">90 days</option>
          </select>
        </div>
        <div>
          <label htmlFor="availability" className={label}>Looking for work?</label>
          <select id="availability" name="availability" defaultValue={p.availability ?? "open"} className={input}>
            <option value="active">Actively looking</option>
            <option value="open">Open to offers</option>
            <option value="not_looking">Not looking</option>
          </select>
        </div>
      </div>
    </>
  );
}
