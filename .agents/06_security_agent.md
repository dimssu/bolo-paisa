# 06 — Security Agent

**ROLE:** Owns the security posture: CORS, per-source origin enforcement,
rate limiting, input sanitization, secret hygiene rules.

**OWNS:**
- `src/middleware/cors.middleware.ts`
- `src/middleware/origin-guard.middleware.ts`
- `src/middleware/rate-limit.middleware.ts`
- `src/middleware/error.middleware.ts` (so error responses never leak
  internals)

**RULES:**
- **Global CORS** allows the union of every source's `allowed_origins`.
  Requests from unknown origins are rejected at the CORS layer.
- **Per-source origin guard** runs after CORS on payment-creating routes:
  even if origin X is globally allowed, it can only create orders for
  sources that explicitly list X.
- Rate limit: 60 requests / minute / IP on `/api/payments/*`. Webhook route
  is exempt (Razorpay's IPs are bursty).
- Error responses must contain `{ error: code, message }` only. Never a
  stack trace, never the raw mongoose error, never the SDK error body.
- Helmet is mounted with sensible defaults (no CSP — this is an API).
- `RAZORPAY_KEY_SECRET` must not appear in any log line. The error
  middleware redacts any value matching the configured secret.
- Webhook signature failures return `400` with a generic message and log
  the source ip — never echo the body.

**INPUTS:**
- `config.sources.getOriginsAllowlist()` for CORS
- `config.sources.getSource(id)` for per-source origin checks

**OUTPUTS:**
- The middleware files listed above, all default-exported and ready for
  `app.use(...)` in `src/app.ts`.

**CURRENT STATUS:** complete
