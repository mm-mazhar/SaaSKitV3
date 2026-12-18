# Email screening, the sign-up hook and the per-network cap

New accounts are screened in two places:

- **Our own forms.** The email sign-in form (`validateEmail` in `app/actions/auth-check.ts`) and member invites (`inviteMember` in `lib/orpc/routers/organization.ts`) both call `screenEmail` before anything else happens.
- **Supabase.** The "Before User Created" auth hook (`app/api/auth/hooks/before-user-created/route.ts`) screens every new account Supabase is about to create. That covers Google sign-ups and anyone calling the Supabase API directly. Existing users signing in never reach the hook.

The master switch is `CHECK_DISPOSABLE_EMAILS` in `lib/constants.ts`.

## Pipeline (`lib/email-screening.ts`)

`screenEmail(email, db, { checkKnownUser = true })` runs the checks cheapest first and stops at the first rejection.

| # | Check | Result | Cost |
|---|-------|--------|------|
| 1 | Normalise: trim, lowercase, take the part after the last `@`, strip trailing dots, convert IDNs to punycode | `invalid` if there is no local part or no dotted domain | none |
| 2 | Trusted provider (gmail.com, outlook.com, icloud.com, proton.me and so on; exact match) | allowed, no further checks | none |
| 3 | Our list `lib/data/disposable-domains.json`, matched on the domain and every parent (`a.b.mailinator.com` matches `mailinator.com`, a bare TLD never matches) | `disposable` | none |
| 4 | Existing user with this email (skipped when `checkKnownUser: false`, as in the hook) | allowed | 1 indexed query |
| 5 | MX lookup (`lib/email-mx.ts`) | `no_mail_servers` on a definite "no"; "yes" and "unknown" continue | DNS, 1.5 s timeout |
| 6 | Cached third-party verdict in `EmailDomainVerdict` (24 h), only when the third-party switch is on | `disposable` or allowed | 1 query |
| 7 | tempmailcheck.com lookup (`lib/email-third-party.ts`), cached on a definite answer | `disposable` | HTTPS, 3 s timeout |
| 8 | Nothing objected | allowed | |

Every lookup failure allows the address. A DNS or provider outage must never stop real people signing up.

**MX details.** ENOTFOUND (the domain does not exist) and a null MX (`.`, RFC 7505) mean "no". ENODATA (no MX record) falls back to an A, then an AAAA lookup: no address either means "no". Timeouts, SERVFAIL and anything else mean "unknown", which is never cached. The cache is in memory per server instance: "yes" for 6 hours, "no" for 10 minutes, at most 2000 domains.

**Third party.** This is off by default. It runs only when `EMAIL_THIRD_PARTY_CHECK_ENABLED=true` **and** `TEMPMAILCHECK_API_KEY` is set. The free plan allows 1,000 checks a month, 100 a day and 1 a second, so the 24 h cache and the earlier checks matter. A 402 or 429 pauses all lookups for 5 minutes. A 401 pauses them for 1 hour and logs an error. The key goes only in the `X-API-Key` header and is never logged. Only `disposable: true` (or `verdict: "disposable"`) rejects.

**Messages** live in `lib/signup-messages.ts` and are shared by the server and the auth error page:

| Reason | Message |
|--------|---------|
| invalid | Enter a valid email address. |
| disposable | Please use a permanent email address (e.g., Gmail, Outlook, or work email). |
| no_mail_servers | That email domain doesn’t appear to receive mail. Please check the address for typos. |
| network cap | Too many accounts have been created from your network today. Please try again tomorrow, or contact us if you think this is a mistake. |

Invites keep their own disposable message ("Disposable emails cannot be invited to organizations…").

## Order in each caller

- **Sign-in form:** the sign-in rate limit first, then screening, so a flood cannot buy unlimited DNS and third-party lookups. The IP key is bucketed with `ipBucket`. A screening error allows the attempt, because the hook screens again at creation.
- **Invites:** screening first, then the invite rate limit, so a rejected address does not use up the inviter's attempt.
- **Hook:** the per-network cap first, then screening with `checkKnownUser: false`.

## The Supabase hook

`POST /api/auth/hooks/before-user-created` runs with `runtime = 'nodejs'` and `dynamic = 'force-dynamic'`. `proxy.ts` only matches `/dashboard`, `/admin`, `/docs/api` and `/api/openapi.json`, so this path is public, as Supabase needs.

- **Signature.** `SUPABASE_AUTH_HOOK_SECRET` holds the `v1,whsec_<base64>` value Supabase generates. To rotate, join two secrets with `|`. The request is verified with `standardwebhooks`. A bad signature, stale timestamp, tampered body or non-JSON body returns 401. A missing secret logs an error and returns 500.
- **Response format.** Supabase only shows a hook's message when the response is **HTTP 200** with a body of `{ "error": { "http_code": 403, "message": "..." } }`. Any other status is replaced with a generic error such as "Unexpected status code returned from hook", and 429/503 are also retried. So:
  - Allow: `200 {}`.
  - Cap: `200 { error: { http_code: 403, message } }`.
  - Screening: `200 { error: { http_code: 400, message } }`.
- **Google sign-ups.** Supabase redirects back with the message in the URL hash, and the callback sends the browser to `/auth/auth-code-error`. That page shows the message **only** if it exactly matches one of ours (`knownSignupRejection`). The hash is attacker-controlled, so arbitrary text would let anyone put words on our site.
- **No email.** Phone and anonymous sign-ups have no email, and they are allowed.

### Setup order (do not change it)

1. Merge and deploy first. If the hook is enabled before the endpoint and secret exist, **every** new sign-up fails.
2. In Supabase, go to Authentication, Auth Hooks, "Before User Created". Choose HTTPS, set the URL to `https://<domain>/api/auth/hooks/before-user-created`, and generate a secret.
3. Put the secret in Vercel as `SUPABASE_AUTH_HOOK_SECRET` and redeploy. Then enable the hook.

## Per-network sign-up cap

The hook counts new accounts per network in the shared `RateLimit` table under the HMAC-hashed key `signup-ip:<ipBucket(ip)>`. The limit is `SIGNUP_LIMIT_PER_IP_PER_DAY` (default 10) per 24 hours. Turn it off with `SIGNUP_IP_LIMIT_ENABLED=false`. The client IP is `metadata.ip_address` from the hook payload.

`ipBucket` (`lib/ip-bucket.ts`) leaves IPv4 unchanged and maps IPv4-mapped IPv6 to the IPv4 address. It groups other IPv6 addresses by /64, because one subscriber can rotate through a whole /64. The sign-in limit uses the same buckets.

The cap **fails open**: if it is disabled, the IP is unusable, `RATE_LIMIT_SECRET` (or its fallbacks) is missing, or the limiter errors, the sign-up is allowed. Over the cap, one `console.warn` is logged without the IP. An invalid number in env logs an error and keeps the default, so a typo never disables the cap.

## Keeping the list fresh

- `scripts/update-domains.mjs` runs as `prebuild`. It downloads the **generic** `domains.json` from `disposable/disposable-email-domains`, not the "strict" list, which includes outlook.com and hotmail.com. The download has a 30 s timeout. The result is validated by `scripts/lib/validate-domain-list.mjs` and must:
  - have at least 50,000 entries;
  - be no more than 10 % smaller than the committed copy;
  - have every entry match `^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$`;
  - contain no protected domain (the trusted providers plus shared suffixes such as co.uk, github.io and vercel.app).

  The file is written through a temp file and renamed into place. On any failure the committed copy is kept, a warning is printed and the script exits 0. It exits 1 only when no usable copy exists.
- Builds only happen when code changes, so `GET /api/cron/refresh-disposable-domains` (Vercel cron `17 6 * * 1`, Mondays 06:17 UTC) POSTs to the Vercel Deploy Hook in `VERCEL_DEPLOY_HOOK_URL`, which rebuilds with a fresh list.
  - It requires `Authorization: Bearer ${CRON_SECRET}`, compared in constant time, and fails closed when `CRON_SECRET` is unset.
  - It returns 200 `skipped` when no hook URL is set, and 502 when the hook fails.
  - The URL is never logged.

## Configuration

All of these are server-only. Never give any of them a `NEXT_PUBLIC_` prefix.

| Variable | Default | Purpose |
|----------|---------|---------|
| `EMAIL_MX_CHECK_ENABLED` | `true` | MX lookups |
| `EMAIL_THIRD_PARTY_CHECK_ENABLED` | `false` | tempmailcheck.com lookups |
| `TEMPMAILCHECK_API_KEY` | (empty) | tempmailcheck.com key |
| `SUPABASE_AUTH_HOOK_SECRET` | (empty) | Hook signing secret(s), `\|`-joined |
| `SIGNUP_IP_LIMIT_ENABLED` | `true` | Per-network cap |
| `SIGNUP_LIMIT_PER_IP_PER_DAY` | `10` | Cap size |
| `VERCEL_DEPLOY_HOOK_URL` | (empty) | Weekly list refresh |
| `CRON_SECRET` | (existing) | Cron auth |
| `RATE_LIMIT_SECRET` | (existing) | HMAC key for limiter buckets |

Boolean switches accept `true`/`false`/`1`/`0`, case-insensitive. Anything else logs an error and keeps the default.

## Tests

```bash
pnpm test:email-screening
# With the scratch Postgres used by the contact tests (verdict cache and the
# 12-concurrent-sign-ups cap test):
CONTACT_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55439/retention_test pnpm test:email-screening
```

No test touches real DNS or the network.

## Checking the live hook

`tests/scripts/verify-signup-hook.ts` checks a deployed app and its Supabase project from your machine. It runs with `tsx`, already a dev dependency, and never prints keys. It is not a `.test.ts` file, so vitest never runs it.

```bash
SUPABASE_ANON_KEY=<anon key> pnpm verify:signup-hook \
  --app-url https://<domain> --supabase-url https://<project>.supabase.co
```

Instead of the flags you can set `APP_URL` and `SUPABASE_URL`. The script also reads `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

| Check | Passes when | A failure usually means |
|-------|-------------|-------------------------|
| 1. Unsigned POST to `/api/auth/hooks/before-user-created` | 401 | 500: `SUPABASE_AUTH_HOOK_SECRET` is not set. 404: not deployed. 3xx: a redirect in front of the route. |
| 2. Supabase `/auth/v1/signup` with a random `@mailinator.com` address | Refused with our disposable message | Accepted: the hook is not enabled (delete the created user). "captcha": CAPTCHA ran first. Generic "hook" error: the secrets don't match. |
| 3. Only with `--create-real-user`: sign-up at a trusted domain | Accepted | Network cap or another rejection, named in the output |

Each check prints `PASS`, `FAIL` or `SKIP`, plus a `Next:` hint on failure. The exit code is 1 if anything failed.

- **CAPTCHA.** Email sign-ins have Supabase CAPTCHA protection on, so check 2 may be refused before the hook runs. Pass a fresh Turnstile token with `--captcha-token <token>`, or check it from the sign-up form instead.
- **`--create-real-user`.** This creates a real user and sends a confirmation email. The default address is random at gmail.com and will bounce, so prefer `--email <an address you own>`. Delete the user in Supabase afterwards.

## Not covered / not verified

- **The real tempmailcheck.com API.** The parser follows their published docs (`disposable`, `verdict`), but it has not been called with a real key.
- **The hook against a live Supabase project.** This covers the signature format, the 200-with-error behaviour, and how the Google-sign-up hash is encoded. They are implemented from Supabase's docs and tested with locally signed requests.
- **What Supabase really reports in `metadata.ip_address`.** If it turns out to be a proxy or shared address, the cap would block everyone behind it. If so, set `SIGNUP_IP_LIMIT_ENABLED=false`.
- **The MX check against real DNS from Vercel.** Resolver behaviour and latency there are untested.
- **The weekly Deploy Hook call.** It has not been triggered against Vercel.
- **Magic-link sign-ups that bypass our form** are screened only by the hook. Until the hook is enabled, a direct Supabase API call skips screening.
