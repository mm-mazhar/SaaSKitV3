# Rate limiting and sign-in CAPTCHA

The app limits abuse-prone actions with fixed-window counters stored in Postgres, so the limits hold across Vercel's serverless instances. Email sign-in can also require a Cloudflare Turnstile CAPTCHA, which Supabase verifies.

## What is limited

| Action | Limit | Where | If the limiter is down |
| --- | --- | --- | --- |
| Inviting a member | 1 per inviter per organization per minute | `inviteMember` in `lib/orpc/routers/organization.ts` | **Fails closed.** No secret returns "Invitations are temporarily unavailable." |
| Email sign-in (magic link) | 5 per email and 30 per IP, per 15 minutes | `validateEmail` in `app/actions/auth-check.ts` | **Fails open.** The attempt is allowed and the error is logged. |
| Contact form | 5 per IP per hour, 3 per email per hour, 100 per day | `lib/contact/rate-limit.ts` | Fails closed. See [contact-form.md](./contact-form.md). |

All the numbers above are defaults that can be overridden per environment. See [Configuration](#configuration).

- **Invites.** The window starts at the first invite. If an invite fails before it is created (for example "already a member" or a plan limit), the attempt is refunded so the inviter can correct it right away. The dialog shows "Please wait N seconds before sending another invite."
- **Sign-in.** The check runs in the server action the form calls before it asks Supabase for a magic link. Someone calling Supabase's API directly skips it. Turnstile and Supabase's own auth rate limits cover that path. The IP cap is roomy because offices and mobile carriers share IPs.
- **Contact form.** It keeps its own `ContactRateLimit` table and clock-hour windows. The shared limiter below does not replace it.

## How it works

- `lib/rate-limit.ts` exports `consumeRateLimit(db, { key, max, windowMs }, secret)`, `refundRateLimit(...)` and `getRateLimitSecret()`.
- Each check is one atomic `INSERT ... ON CONFLICT DO UPDATE` on the `RateLimit` table, so concurrent requests can't slip past the limit. The window starts at the first attempt. Once it expires, the next attempt opens a new one.
- Rejected attempts still count, but they never extend the window. `retryAfterSeconds` counts from the first attempt.
- Keys are HMAC-SHA256 hashes of the bucket name (for example `invite:<orgId>:<userId>`, `signin-email:<email>`), keyed with the secret. The table never holds a raw IP, email or id. Rotating the secret resets every counter.
- Expired rows are deleted lazily on the next check, so no cron job is needed.
- **Client IP.** `lib/request-ip.ts` uses the first `x-forwarded-for` entry on Vercel (`VERCEL=1`), which Vercel sets. Anywhere else the header can be forged, so every request counts as the same IP, `'local'`. On localhost the per-IP limits therefore apply to all your local traffic together. Hosting outside Vercel needs `getClientIp` adapted to that platform's trusted header.

## Configuration

| Variable | Notes |
| --- | --- |
| `RATE_LIMIT_SECRET` | Server-only HMAC key for invites and sign-in. Falls back to `CONTACT_RATE_LIMIT_SECRET`, then `CRON_SECRET`. Generate with `openssl rand -hex 32`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public Turnstile site key. Empty hides the widget and sign-in works without CAPTCHA. |

Limit numbers are read from server-only env vars in `lib/rate-limit-config.ts`. Leave a variable empty to use its default. A value that isn't a positive whole number logs an error and falls back to the default. Changes apply after a redeploy, or after a dev-server restart locally.

| Variable | Default | Limit |
| --- | --- | --- |
| `SIGNIN_LIMIT_PER_EMAIL` | 5 | Sign-in attempts per email per window |
| `SIGNIN_LIMIT_PER_IP` | 30 | Sign-in attempts per IP per window |
| `SIGNIN_LIMIT_WINDOW_MINUTES` | 15 | Sign-in window |
| `INVITE_LIMIT_MAX` | 1 | Invites per inviter per organization per window |
| `INVITE_LIMIT_WINDOW_SECONDS` | 60 | Invite window |
| `CONTACT_LIMIT_PER_IP_PER_HOUR` | 5 | Contact messages per IP per clock hour |
| `CONTACT_LIMIT_PER_EMAIL_PER_HOUR` | 3 | Contact messages per email per clock hour |
| `CONTACT_LIMIT_TOTAL_PER_DAY` | 100 | Contact messages site-wide per UTC day |

Supabase Auth's own limits (emails per hour, sign-ins per 5 minutes, minimum interval) are set in the Supabase dashboard and can't be set from `.env`.

After pulling: run `pnpm prisma generate`, then `pnpm prisma migrate deploy`, then fully restart the dev server. The server caches the Prisma client on `globalThis`, so a stale one throws `Cannot read properties of undefined (reading 'deleteMany')`. `pnpm build` runs `prisma migrate deploy`, so a Vercel preview applies the migration to the Preview environment's database.

On Supabase, also run the `RateLimit` lines in [RLS_ALL.md](./RLS_ALL.md). They revoke `anon` and `authenticated` and add the service-role policy.

## Turnstile and Supabase setup (manual)

1. **Cloudflare → Turnstile:** create one widget. It serves both local and production, because the template uses a single Supabase project. Add `localhost` and your production domain to its hostname list.
2. **Supabase → Authentication → Attack Protection:** enable CAPTCHA protection with the provider **Turnstile by Cloudflare**. Don't pick hCaptcha: the wrong provider fails with `invalid-input-response`. Paste the Turnstile **secret** key into the "Captcha secret" field.
3. **The secret key lives only in Supabase.** Never put it in `.env` or Vercel. The site key is public: in Vercel, add `NEXT_PUBLIC_TURNSTILE_SITE_KEY` as a plain config variable, not a secret, and redeploy.
4. **Supabase → Authentication → Rate Limits:** set emails per hour to 100 (this needs custom SMTP), sign-ups and sign-ins to 30 per 5 minutes, and the minimum interval per user to 60 seconds. Lower the email limit as traffic grows.

Once Supabase CAPTCHA is on, every `signInWithOtp` call needs a token. Keep the site key set in every environment that uses that Supabase project. Google sign-in (OAuth) isn't covered by Supabase CAPTCHA, so it shows no widget.

## Tests

`tests/contact/shared-rate-limit.test.ts` runs `consumeRateLimit` against a scratch Postgres. It uses the same setup and the same guard as the contact rate-limit tests:

```bash
export CONTACT_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55439/retention_test
DATABASE_URL=$CONTACT_TEST_DATABASE_URL DIRECT_URL=$CONTACT_TEST_DATABASE_URL pnpm prisma migrate deploy
pnpm test:contact
```

See [contact-form.md](./contact-form.md#tests) for creating the throwaway cluster.
