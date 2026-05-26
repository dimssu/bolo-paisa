# QA Report

Date: 2026-05-26
Auditor: QA Agent (07)

## Code health

| Check                                                  | Result |
|--------------------------------------------------------|--------|
| `tsc --noEmit` clean                                   | PASS   |
| `tsc` production build emits `dist/` cleanly           | PASS   |
| `strict: true` in tsconfig                             | PASS   |
| `noUnusedLocals` / `noUnusedParameters` enabled        | PASS   |
| No stray `any` on service/controller boundaries        | PASS   |
| All declared dependencies are used                     | PASS   |

## Multi-tenancy

| Check                                                              | Result |
|--------------------------------------------------------------------|--------|
| `source_id` required + validated on `create-order` and `verify`    | PASS — `originGuard` + Zod schema |
| `getSource()` is the only resolver of a source by id               | PASS   |
| Adding a source = one entry in `sources.config.json`               | PASS — see README "Add a new source" |
| Every `Payment` document carries `source_id`                       | PASS — schema enforces |
| `source_id` indexed on `payments` collection                       | PASS — single index + compound `(source_id, created_at)`, `(source_id, status)` |

## Razorpay correctness

| Check                                                          | Result |
|----------------------------------------------------------------|--------|
| Amount sent in paise (integer)                                 | PASS — `Math.round(amount * 100)` then int validation |
| Payment signature uses HMAC-SHA256 + `timingSafeEqual`         | PASS — `safeEqualHex` in service |
| Webhook reads raw body before JSON parser                      | PASS — `express.raw` mounted before `express.json` in payments router |
| Webhook idempotent                                              | PASS — `processed_events.event_id` unique index + duplicate-key handling |
| Webhook secret resolution supports per-source override         | PASS — `webhook_secret_env` on source, fallback to global |

## Security

| Check                                                              | Result |
|--------------------------------------------------------------------|--------|
| CORS allowlist sourced from `sources.config.json`                  | PASS — `getOriginsAllowlist()` |
| Per-source origin guard runs on `create-order` and `verify`        | PASS — `originGuard` middleware |
| Rate limit on `/api/payments/*` (webhook excluded)                 | PASS — applied to `/create-order`, `/verify`, `/` (list); not applied to `/webhook` |
| Helmet mounted globally                                            | PASS — `app.ts` |
| `RAZORPAY_KEY_SECRET` only in approved files                       | PASS — `env.ts`, `razorpay.service.ts`, `logger.ts` (for redaction) |
| Error responses do not leak internals                              | PASS — `error.middleware.ts` normalizes everything |
| Logger redacts known secrets                                       | PASS — `logger.ts` `redact()` |
| `.env` in `.gitignore`                                             | PASS   |
| `x-powered-by` disabled                                            | PASS — `app.disable('x-powered-by')` |

## Boot safety

| Check                                                                  | Result |
|------------------------------------------------------------------------|--------|
| Invalid env → process exits non-zero                                   | PASS — `loadEnv()` → `process.exit(1)` |
| Missing or invalid `sources.config.json` → process exits non-zero      | PASS — `loadSources()` → `process.exit(1)` |
| Duplicate source id → process exits non-zero                           | PASS — explicit check in `loadSources()` |
| Initial MongoDB connect failure → process exits non-zero               | PASS — `server.ts` try/catch around `mongoose.connect` |
| MongoDB `serverSelectionTimeoutMS: 10000` (bounded boot wait)          | PASS   |

## Docs

| Check                                                                  | Result |
|------------------------------------------------------------------------|--------|
| `ARCHITECTURE.md` exists and matches implementation                    | PASS   |
| `src/models/SCHEMA_DECISIONS.md` exists                                | PASS   |
| `DECISIONS.md` exists                                                  | PASS   |
| `.agents/*.md` exist for every agent                                   | PASS   |
| `README.md` documents env setup, dev run, source addition, e2e test    | PASS   |
| `.env.example` present                                                 | PASS   |

## Fixes applied during audit

None required. All checks passed on first pass.

## Outstanding manual steps

- Operator must populate `.env` with real Razorpay keys, webhook secret,
  and MongoDB URI before running.
- If using per-source webhook secrets, configure the matching env vars
  (e.g. `BUILDSPACE_WEBHOOK_SECRET`).
- Configure the Razorpay dashboard webhook URL to point at
  `https://<host>/api/payments/webhook` and subscribe to
  `payment.captured`, `payment.failed`, `refund.created`.

**Verdict: PASS — service is ready to run.**
