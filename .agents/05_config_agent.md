# 05 — Config Agent

**ROLE:** Defines the schema for `sources.config.json`, validates env vars at
boot, and exposes a typed `getSource(sourceId)` helper. Adding a new source
must be a one-line JSON change with zero code edits.

**OWNS:**
- `sources.config.json`
- `src/config/env.ts` (typed env loader using Zod)
- `src/config/sources.ts` (loader + validator for the source registry)
- `src/config/index.ts` (re-exports)

**RULES:**
- All config validation happens at boot. A bad env or a malformed source
  entry must crash the process before the HTTP listener starts.
- The source schema is fixed:
  ```jsonc
  {
    "id": "buildspace",                    // unique, [a-z0-9_-]
    "name": "Buildspace",                  // display name
    "allowed_origins": ["https://buildspace.so"],
    "default_currency": "INR",
    "webhook_secret_env": "BUILDSPACE_WEBHOOK_SECRET", // optional; falls back to RAZORPAY_WEBHOOK_SECRET
    "metadata": { /* arbitrary key/value, optional */ }
  }
  ```
- Source ids must be unique. Duplicate ids = boot failure.
- `getSource(sourceId)` returns `null` if the id is unknown. Controllers
  must check and return `400 unknown_source` — never `500`.
- Env vars are loaded via `dotenv` only when `NODE_ENV !== 'production'`.
  In production, the process trusts the host's injected env.

**INPUTS:**
- `.env` (dev) or process env (prod)
- `sources.config.json`

**OUTPUTS:**
- `config.env` — typed `Env` object
- `config.sources.getSource(id)`, `config.sources.listSources()`
- `config.sources.getOriginsAllowlist()` — flat array of every allowed
  origin across every source (for the global CORS layer)

**CURRENT STATUS:** complete
