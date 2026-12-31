# VerifyHire

Consent-based background verification for employers in India, a reusable
verified "passport" for candidates, an opt-in pool of pre-verified talent,
and hiring from that pool through to an offer.

This release covers every phase in the plan: verification, the passport and
opt-in pool, the hiring marketplace, and frontline/gig onboarding. Check
results are still **simulated** until real providers are contracted (see
"What is simulated" below).

## What works

**Employers**
- Sign up (company + first admin, 3 free credits), sign in, invite teammates
  as admin or recruiter by email, change roles, remove people
- Request a verification: the candidate is emailed a private link
- Case view: check results, employment timeline, exceptions, uploaded
  documents and address, audit trail, reminders, HR decision, printable report
- Frontline onboarding: paste or upload a list of "name, email" and send a
  verification to everyone at once (up to 500), track the batch, remind
  whoever hasn't finished
- Talent pool: search opted-in, pre-verified profiles with names hidden;
  shortlist, or send a profile request with a note (holds one credit, given
  back if the candidate declines)
- Jobs and hiring: open jobs, source from the pool for a job, a pipeline
  (shortlisted, waiting for candidate, contact unlocked, interviewing, offer,
  hired, not progressing), record a hire with first-year CTC
- Success fee: a hire of someone found in the pool raises a 4% success-fee
  invoice (plus 18% GST), due in 15 days
- Billing: buy credit packs (test checkout), invoices with GSTIN, credit history
- Reports and settings (email status, which checks are live or simulated)
- Each organisation only sees its own cases, jobs and requests

**Candidates**
- Every candidate page needs a 6-digit code sent to their email, so a
  forwarded link alone shows nothing. Codes last 10 minutes, five wrong tries
  lock the code, at most five codes an hour.
- Consent screen: what will be checked, why, for how long. Agree or decline,
  withdraw later.
- Details: employment history, highest qualification, current address and PIN,
  and uploads (ID document, selfie with the phone camera, payslip, relieving
  letter, address proof). Files are checked by their content, not their name
  (JPG, PNG, WebP or PDF, 5 MB each).
- See every result and explain any mismatch before HR decides
- Passport: verified badges, "visible to employers" switch, accept or decline
  profile requests, edit profile, see who viewed it, refresh the verification
- Sign up without an employer at `/join` and verify themselves for free;
  sign in later at `/me` with an email code

**Privacy**
- After a closed, declined or withdrawn case passes its retention period,
  uploaded files, declared history, address and explanations are deleted.
  Check results and the audit trail stay. This runs hourly inside the server
  and from `POST /api/cron/retention`.
- Uploaded files are served only to the employer who ran the case, the
  candidate, or a provider holding a 24-hour signed link.

## What is simulated or needs an account

- **Check results are simulated** unless a provider is connected. The
  simulated providers do use what the candidate gives: identity needs an ID
  and a selfie, documents needs a payslip, address needs a valid PIN and
  proof. They do not actually verify anything.
- **Email** goes through a Gmail account once `VH_GMAIL_USER` and
  `VH_GMAIL_APP_PASSWORD` are set. Until then nothing is sent and every email
  (sign-in codes included) is shown in the demo inbox at `/inbox`. There is no SMS.
- **Payments** use a test checkout. A real gateway (for example Razorpay)
  replaces `startCreditPurchase`/`confirmPayment` in `src/lib/billing.ts`.
- Credit pack prices in `src/lib/domain.ts` are placeholders.

## Run it

Needs Node.js 22.13 or newer (it uses the built-in `node:sqlite`).

```bash
npm install
npm run dev          # http://localhost:3000
```

Employer sign-in: `priya@acme.example` (Acme Software admin),
`dev@acme.example` (Acme recruiter) or `rahul@lumen.example` (Lumen Fintech).
The demo password is `demo1234` unless you set `VH_DEMO_PASSWORD` before the
database is first created.

Candidate sign-in: open `/me`, enter for example `kavya@example.com`, then
take the code from `/inbox`.

The database is a single SQLite file at `data/verifyhire.db`, created and
filled with sample data on first start. A first-release database upgrades in
place. Delete the `data` folder to reset.

For a production build:

```bash
npm run build
VH_SESSION_SECRET=<long random string> npm start
```

| Variable | Purpose |
| --- | --- |
| `VH_SESSION_SECRET` | Signs sessions and sign-in codes. Required in production. |
| `VH_APP_URL` | Public address used in email links. Default `http://localhost:3000`. |
| `VH_GMAIL_USER` | Gmail address the app sends from. |
| `VH_GMAIL_APP_PASSWORD` | A Google app password for that account (needs 2-step verification on). |
| `VH_MAIL_FROM` | Optional "From" line, default `VerifyHire <VH_GMAIL_USER>`. |
| `VH_DEMO_INBOX` | `1` turns on `/inbox` in production (demo servers only: it shows sign-in codes). Always on in development. |
| `VH_DB_PATH` | Where the SQLite file lives. Default `data/verifyhire.db`. |
| `VH_UPLOAD_DIR` | Where uploads are stored. Default `data/uploads`. |
| `VH_DEMO_PASSWORD` | Password for the seeded demo users. Default `demo1234`. |
| `VH_CRON_SECRET` | Bearer token for `POST /api/cron/retention`. |
| `VH_RETENTION_TIMER` | `0` turns off the hourly in-process retention run. |
| `VH_PROVIDER_<CHECK>` | `webhook` sends that check (IDENTITY, EMPLOYMENT, EDUCATION, DOCUMENTS, ADDRESS) to a real provider. |
| `VH_PROVIDER_WEBHOOK_URL` | Where those checks are posted. |
| `VH_PROVIDER_WEBHOOK_SECRET` | Shared secret for signing both directions. |

### Connecting a real check provider

With `VH_PROVIDER_IDENTITY=webhook` (for example), submitting details posts
`{ case_code, check_type, input, files: [{ kind, url }], callback_url }` to
`VH_PROVIDER_WEBHOOK_URL`, signed in the `X-VH-Signature` header
(HMAC-SHA256 of the body with the shared secret, base64url). File links work
for 24 hours. The check shows "In progress" until the provider posts
`{ case_code, check_type, status, summary }` back to `/api/providers/callback`,
signed the same way. A small adapter in front of a vendor's own API fits this
contract.

## Checks

```bash
npm test             # engine, money, codes, and full flows on a throwaway database
npm run typecheck
npm run lint
```

## Code map

- `src/lib/db.ts`: schema, migrations and connection
- `src/lib/sql.ts`: query helpers, audit and credit ledger
- `src/lib/repo.ts`: cases, consent, details, passport, pool search
- `src/lib/market.ts`: jobs, profile requests, unlock, pipeline, success fee
- `src/lib/billing.ts`, `src/lib/team.ts`, `src/lib/workforce.ts`, `src/lib/candidates.ts`
- `src/lib/engine.ts` and `src/lib/providers.ts`: checks and providers
- `src/lib/mailer.ts` and `src/lib/emails.ts`: Gmail sending and the email texts
- `src/lib/storage.ts`: uploaded files on disk
- `src/app/actions.ts`, `employer-actions.ts`, `candidate-actions.ts`: server actions
- `src/app/(employer)/…`: employer pages; `src/app/c`, `src/app/p`, `/verify`, `/me`, `/join`: candidate pages

## Next steps

1. Pick and connect real verification providers, starting with identity.
2. Connect the Gmail account (or a transactional email service at volume).
3. A payment gateway for credit packs and success-fee invoices.
4. Move from SQLite and local files to hosted Postgres and object storage, and deploy.
5. Hindi and other languages on the candidate pages for frontline workers.
