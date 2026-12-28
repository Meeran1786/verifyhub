# VerifyHire

Consent-based background verification for employers in India, with a reusable
verified "passport" for candidates and an opt-in pool of pre-verified talent.

This is the **first release (Phase 1 verification MVP)**, built from the four
approved sample screens: employer case view, candidate consent, candidate
passport and the talent pool.

## What works

**Employer (sign in required)**
- Overview with case counts and recent cases
- Request a verification: candidate, role, check package, purpose and retention.
  Uses one credit.
- Case view: check results, employment timeline, exceptions, audit trail
- Ask the candidate to explain, send reminders, mark an exception reviewed
- Record the HR decision (proceed, on hold, not proceeding) with a note
- Printable report (save as PDF from the browser)
- Talent pool search over opted-in profiles with names hidden, shortlist and
  request profile (Phase 2 preview), and a "Requests sent" list
- Reports and settings pages
- Each organisation only sees its own cases

**Candidate (private link, no sign-in)**
- Consent screen that shows what will be checked, why, and for how long
- Agree or decline. Consent can be withdrawn later.
- Add employment history and highest qualification
- See every result, and explain any mismatch before HR decides
- Verified passport with a "visible to employers" switch and a list of who saw it

**Checks engine**
- Employment date overlaps longer than one month are found automatically and
  raised as an exception for the candidate to explain. They are never treated
  as misconduct.
- Each check type runs through a provider interface (`src/lib/engine.ts`).

## What is simulated or not built yet

- **All check results are simulated.** Identity, employment, education,
  documents and address come from stand-in providers. Real providers (ID and
  DigiLocker vendors, employer outreach, university records, document OCR)
  plug into the same `Provider` interface once contracts are in place.
- No email or SMS sending. The employer copies the consent link from the case page.
- No ID selfie or document upload yet.
- Candidate links are bearer links. Production should add an OTP to the
  candidate's phone before showing results.
- Credits can't be bought online yet.
- Pool requests are recorded, but the candidate side of accepting a request
  and unlocking contact details is not built.

## Run it

Needs Node.js 22.13 or newer (it uses the built-in `node:sqlite`).

```bash
npm install
npm run dev          # http://localhost:3000
```

Sign in with `priya@acme.example` (Acme Software) or `rahul@lumen.example`
(Lumen Fintech). The demo password is `demo1234` unless you set
`VH_DEMO_PASSWORD` before the database is first created.

The database is a single SQLite file at `data/verifyhire.db`, created and
filled with sample data on first start. Delete the `data` folder to reset.

For a production build:

```bash
npm run build
VH_SESSION_SECRET=<long random string> npm start
```

| Variable | Purpose |
| --- | --- |
| `VH_SESSION_SECRET` | Signs employer session cookies. Required in production. |
| `VH_DB_PATH` | Where the SQLite file lives. Default `data/verifyhire.db`. |
| `VH_DEMO_PASSWORD` | Password for the seeded demo users. Default `demo1234`. |

## Checks

```bash
npm test             # unit tests for the checks engine
npm run typecheck
npm run lint
```

## Code map

- `src/lib/db.ts`: schema and connection
- `src/lib/repo.ts`: all reads and writes (the only file with SQL besides `db.ts` and the seed)
- `src/lib/engine.ts`: overlap detection and check providers
- `src/lib/seed.ts`: sample data matching the approved screens
- `src/app/actions.ts`: server actions, with sign-in checks for employer actions
- `src/app/(employer)/…`: employer pages
- `src/app/c/[token]/…`: candidate consent, details and status
- `src/app/p/[token]`: candidate passport

## Next steps

1. Pick and integrate real verification providers, starting with identity.
2. Email and SMS for consent links and reminders, plus candidate OTP.
3. Document and selfie upload with storage and retention-based deletion.
4. Move from SQLite to hosted Postgres and deploy.
5. Credit purchase and invoicing.
