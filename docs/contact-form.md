# Contact form

The `/contact` page has a public form for support, privacy, and terms-and-billing requests. Visitors do not need to sign in.

## Behavior

- The form calls the `contact.submit` oRPC procedure (`POST /contact/submit`, `lib/orpc/routers/contact.ts`), which emails the message through Resend to the inbox for the chosen topic.
- **Messages are not stored in the database.** The only rows written are short-lived, hashed rate-limit counters (`ContactRateLimit`).
- **Success means Resend accepted the email**, not that it reached the inbox. Check Resend's dashboard for bounces and delivery status.
- **The visitor's email is only the reply-to.** Every message is sent from `RESEND_FROM` to one of our own inboxes, so the form can't be used to email arbitrary addresses.
- The client generates a `submissionId` per message and reuses it while the visitor retries the same text. The server sends it as Resend's idempotency key (`contact/<submissionId>`), so a retry after a timeout cannot send a duplicate email.

The procedure runs these checks in order:

1. **Same origin.** The request's `Origin` host must equal its `Host`. A missing, unparsable, or different Origin returns `FORBIDDEN`.
2. **Honeypot.** A visually hidden `website` field. If it has a value, the server returns success without sending anything.
3. **Configuration.** Without a rate-limit secret, `RESEND_API_KEY`, or `RESEND_FROM`, the procedure returns `SERVICE_UNAVAILABLE`.
4. **Bot check.** When Turnstile is configured, a missing or refused token returns `BAD_REQUEST`. If Cloudflare is unavailable, the message is let through. See below.
5. **Rate limit** (below). Over the limit returns `TOO_MANY_REQUESTS`.
6. **Delivery.** A Resend failure returns `SERVICE_UNAVAILABLE` with a generic message. Provider errors are logged server-side and never returned to the visitor.

| Topic | Inbox |
| --- | --- |
| General support | `EMAIL_CONTACT` |
| Privacy request | `EMAIL_PRIVACY` |
| Terms and billing | `EMAIL_TERMS` |

## Bot check (Cloudflare Turnstile)

The form can show a Cloudflare Turnstile challenge. Our server verifies the token with Cloudflare (`lib/turnstile.ts`) before the rate limit is charged, so a bot without a valid token can't use up a real visitor's allowance.

- **It's a separate widget from sign-in.** Sign-in tokens are verified by Supabase, using the secret saved in Supabase's "Captcha secret" field, and that secret never goes in `.env` or Vercel. The contact form has no Supabase in the loop, so it uses its own widget, and our server holds that widget's secret.
- **Env vars:** `NEXT_PUBLIC_TURNSTILE_CONTACT_SITE_KEY` (public) and `TURNSTILE_CONTACT_SECRET_KEY` (server-only, never `NEXT_PUBLIC_`).
- **Both are needed.** The check is on only when both are set. A secret without a site key would block every visitor, because the form could never get a token. With either one missing, the form works without a challenge.
- **Results:**
  - A missing token returns "Please complete the verification and try again."
  - A token Cloudflare refuses (invalid, expired or already used) returns "Verification failed. Please try again."
  - Neither charges the rate limit or sends anything.
- **It fails open.** If Cloudflare is down, times out (after 5 s), or rejects our secret (`invalid-input-secret`, `missing-input-secret`, `internal-error`), the message still goes through. The rate limits still apply, and the error codes are logged without the secret.
- **Tokens are single-use.** The form resets the widget after every attempt, successful or not, and the mutation never auto-retries, since a retry would resend a spent token. The token isn't part of the retry signature, so resending the same message keeps its `submissionId`.

Setup: create a second Turnstile widget in Cloudflare and add `localhost` and your production domain to its hostname list. Then set both env vars in Vercel and redeploy.

## Limits

| Limit | Window | Env override |
| --- | --- | --- |
| 5 submissions per IP | per clock hour | `CONTACT_LIMIT_PER_IP_PER_HOUR` |
| 3 submissions per email address (case-insensitive) | per clock hour | `CONTACT_LIMIT_PER_EMAIL_PER_HOUR` |
| 100 submissions in total | per UTC day | `CONTACT_LIMIT_TOTAL_PER_DAY` |

The numbers are the defaults. Set the env var to a positive whole number to change one (`lib/rate-limit-config.ts`). An invalid value logs an error and uses the default. The windows themselves are fixed.

- Counters live in Postgres (`lib/contact/rate-limit.ts`), so they hold across serverless instances.
- Keys are HMAC-SHA256 hashes of the IP or email plus the window, keyed with `CONTACT_RATE_LIMIT_SECRET` (or `CRON_SECRET`). The table never holds a plain IP or email.
- All three counters update in one transaction. If any limit rejects, none of them are charged.
- Expired counters are deleted on the next submission, so no cron job is needed.
- **Client IP.** On Vercel (`VERCEL=1`) the IP is the first `x-forwarded-for` entry, which Vercel sets. Anywhere else that header can be forged, so every request shares one `local` bucket. On localhost that means 5 submissions per hour in total. If you host somewhere other than Vercel, all visitors share that bucket too, so adapt `getRequestInfo` in `lib/orpc/context.ts` to your platform's trusted client-IP header.
- Rotating the secret resets all counters, because the hashed keys change.

## Configuration

These are read on the server and rendered into public pages. They have no `NEXT_PUBLIC_` prefix, and **no secret may ever go in a `PUBLIC_*` or `EMAIL_*` variable**.

| Variable | Default | Used for |
| --- | --- | --- |
| `PUBLIC_LEGAL_NAME_PARENT` | `SaaSKitv3 LLC` | Legal name on the contact page and footer copyright |
| `PUBLIC_LEGAL_NAME_AS_DBA` | `SaaSKitv3` | Trading name in the page copy and email subjects |
| `PUBLIC_LEGAL_ADDRESS_LINE1` | empty | Office address, line 1 |
| `PUBLIC_LEGAL_CITY` | empty | Office address |
| `PUBLIC_LEGAL_STATE` | empty | Office address |
| `PUBLIC_LEGAL_ZIP` | empty | Office address |
| `PUBLIC_LEGAL_COUNTRY` | empty | Office address |
| `PUBLIC_CONTACT_PHONE` | empty | Phone channel. Empty hides it once an address is set |
| `EMAIL_CONTACT` | `contact-us@saaskitv3.com` | General support inbox |
| `EMAIL_PRIVACY` | `privacy@saaskitv3.com` | Privacy inbox |
| `EMAIL_TERMS` | `terms@saaskitv3.com` | Terms and billing inbox |

If every address variable is empty, the contact page falls back to the placeholder `APP_OFFICE_ADDRESS` and `APP_PHONE_*` constants in `lib/constants.ts`, so a fresh clone renders as before.

Secrets (server-only, never `NEXT_PUBLIC_`):

| Variable | Required | Used for |
| --- | --- | --- |
| `RESEND_API_KEY` | yes | Sending through Resend |
| `RESEND_FROM` | yes | Sender address. Must be on a domain verified in Resend |
| `CONTACT_RATE_LIMIT_SECRET` | recommended | HMAC key for rate-limit counters. Generate with `openssl rand -hex 32` |
| `CRON_SECRET` | fallback | Used as the HMAC key when `CONTACT_RATE_LIMIT_SECRET` is unset |

Set every variable in Vercel for each environment (Production, Preview, Development). Changing one needs a redeploy, because Vercel applies env changes only to new deployments.

## Setup

After pulling this change:

```bash
pnpm prisma migrate deploy
pnpm prisma generate
```

Then fully restart the dev server. It caches the Prisma client on `globalThis`, so a stale client throws `Cannot read properties of undefined (reading 'deleteMany')` until the process restarts.

`pnpm build` runs `prisma migrate deploy`, so a Vercel preview build applies this migration to whatever database the Preview environment points at.

Once deployed, send one real message per topic and confirm each reaches its inbox exactly once. The automated tests mock Resend and cannot prove delivery.

### Supabase

The migration enables RLS on `ContactRateLimit` and revokes `PUBLIC` access. Supabase grants `anon` and `authenticated` directly, so also run the `ContactRateLimit` lines in [RLS_ALL.md](./RLS_ALL.md) to revoke those roles and add the service-role policy.

## Tests

The contact tests live in `tests/contact/` with their own Vitest config, so they don't need the root suite's live `DATABASE_URL`.

```bash
pnpm test:contact
```

This runs the company-details unit tests and the delivery tests (Resend and the rate limiter mocked). The rate-limit tests against Postgres are skipped unless `CONTACT_TEST_DATABASE_URL` is set. They `TRUNCATE` the table, so they refuse to run against anything other than `127.0.0.1:55439/retention_test`. To run them against a throwaway cluster:

```bash
# Create and start a scratch cluster (PostgreSQL 16 shown; adjust the bin path).
PGBIN=/usr/lib/postgresql/16/bin
$PGBIN/initdb -D /tmp/pg-contact -U postgres --auth=trust
$PGBIN/pg_ctl -D /tmp/pg-contact -o "-p 55439 -c listen_addresses=127.0.0.1" -l /tmp/pg-contact.log start
createdb -h 127.0.0.1 -p 55439 -U postgres retention_test

# Apply the migrations and run the tests.
export CONTACT_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55439/retention_test
DATABASE_URL=$CONTACT_TEST_DATABASE_URL DIRECT_URL=$CONTACT_TEST_DATABASE_URL pnpm prisma migrate deploy
pnpm test:contact

# Tear down.
$PGBIN/pg_ctl -D /tmp/pg-contact stop && rm -rf /tmp/pg-contact
```
