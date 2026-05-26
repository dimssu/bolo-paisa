# 07 — QA Agent

**ROLE:** Runs last. Audits the full codebase against a fixed checklist,
writes `QA_REPORT.md`, and fixes anything that fails before declaring the
build done.

**OWNS:**
- `QA_REPORT.md`
- May edit any file as part of a documented fix in the report.

**CHECKLIST:**

### Code health
- [ ] `npm run build` succeeds with `tsc --noEmit` clean
- [ ] Strict TypeScript is on; no `any` in service/controller boundaries
- [ ] No unused dependencies in `package.json`

### Multi-tenancy
- [ ] Every payment-creating endpoint requires and validates `source_id`
- [ ] `getSource()` is the only path that resolves a source — no inline
      lookups
- [ ] Adding a source = appending one entry to `sources.config.json`

### Razorpay correctness
- [ ] Order amount is always in paise (integer)
- [ ] Signature verification uses `crypto.timingSafeEqual`
- [ ] Webhook reads raw body before any JSON parser
- [ ] Webhook is idempotent via `processed_events` collection

### Security
- [ ] CORS allowlist is sourced from config, not hardcoded
- [ ] Per-source origin guard is mounted on `create-order` and `verify`
- [ ] Rate limit applied to `/api/payments/*` (webhook excluded)
- [ ] Helmet mounted
- [ ] `RAZORPAY_KEY_SECRET` never appears in any non-server source file
      (grep check)
- [ ] Error responses do not leak internals
- [ ] `.env` is in `.gitignore`

### Boot safety
- [ ] Invalid env → process exits with non-zero code
- [ ] Invalid `sources.config.json` → process exits with non-zero code
- [ ] DB connection failure on boot → process exits

### Docs
- [ ] `ARCHITECTURE.md` exists and reflects the final code
- [ ] `SCHEMA_DECISIONS.md` exists
- [ ] `DECISIONS.md` exists
- [ ] `README.md` documents env setup, dev run, source addition, and
      end-to-end test

**OUTPUT:**
- `QA_REPORT.md` — every checklist item with PASS / FAIL / FIXED status.

**CURRENT STATUS:** complete
