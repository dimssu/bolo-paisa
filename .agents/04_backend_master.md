# 04 — Backend Master Agent

**ROLE:** Wires the Express application: routes, controllers, error handling,
DB connection, server bootstrap.

**OWNS:**
- `src/app.ts`
- `src/server.ts`
- `src/routes/`
- `src/controllers/`
- `src/utils/` (small generic helpers — async wrapper, logger, etc.)

**RULES:**
- Controllers are thin: parse + validate input, call service, persist with
  the model, return JSON. No SDK calls, no signature math.
- Every route mounts the Security Agent's middleware in the correct order:
  `helmet → cors → rateLimit → originGuard → body parsers → route`.
- The webhook endpoint reads the raw body — it must be wired BEFORE the JSON
  body parser, otherwise signature verification breaks.
- `source_id` is required on every payment-creating request and validated
  against the Config Agent's source registry before any further work.
- The process exits non-zero on:
  - invalid env vars
  - invalid `sources.config.json`
  - failed initial MongoDB connection

**INPUTS:**
- Models from `src/models/`
- Razorpay service from `src/services/razorpay.service.ts`
- Config from `src/config/`
- Middleware from `src/middleware/`

**OUTPUTS:**
- A runnable Express server: `npm run dev` boots, `/health` returns 200.

**CURRENT STATUS:** complete
