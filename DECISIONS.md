# Decision Log

Each entry: date, decision, rationale, alternatives considered.

---

## 2026-05-26 — Express over Fastify / Nest

**Decision:** Use Express 4.

**Rationale:** Brief mandates Express unless there's a strong reason to
deviate. There isn't: the API surface is six endpoints, request rates are
modest, and Express has the broadest community examples for Razorpay
webhook raw-body handling.

---

## 2026-05-26 — Mongoose over the native MongoDB driver

**Decision:** Use Mongoose 8.

**Rationale:** Multi-tenant data with a small, fixed shape benefits from
schema enforcement, lifecycle hooks, and index declarations colocated with
the model. The native driver would push that responsibility into every
controller.

---

## 2026-05-26 — Sources live in `sources.config.json`, not in MongoDB

**Decision:** Source registry is a checked-in JSON file loaded at boot.

**Rationale:** The brief says "adding a new source = one new JSON entry,
zero code changes." A DB-backed registry would require a migration and an
admin UI for the same result. The file is version-controlled, reviewed in
PRs, and small enough to fit in memory.

**Alternative:** sources collection in MongoDB. Rejected — overkill for the
expected cardinality (single-digit sources) and adds a runtime dependency
for what is effectively deployment config.

---

## 2026-05-26 — `tsx watch` for dev, `tsc` for build

**Decision:** Dev script uses `tsx watch src/server.ts`. Production build
uses `tsc` to emit `dist/`.

**Rationale:** `tsx` removes the transpile-cycle pain in dev. `tsc` gives a
deterministic prod artifact with no runtime TS dependency.

---

## 2026-05-26 — Money in paise as integers

**Decision:** Amount is stored as `amount_paise: number` (integer). API
accepts `amount` in major unit (rupees) and converts at the boundary.

**Rationale:** Razorpay's API takes paise. Storing the same unit avoids
rounding drift. Integer fields prevent float comparison issues in reports.

---

## 2026-05-26 — Webhook idempotency via dedicated collection

**Decision:** A `processed_events` collection keyed on Razorpay's event id
with a unique index.

**Rationale:** Razorpay retries on non-2xx and occasionally redelivers
successful events. Naïve handlers double-count. The unique index lets two
parallel workers race safely — one wins the insert, the other gets
`E11000` and treats it as already-processed.

---

## 2026-05-26 — Zod for env + config validation

**Decision:** Use Zod schemas for `process.env` and `sources.config.json`.

**Rationale:** Both need to fail loudly at boot, and Zod gives one library
for both with TS inference. Avoids hand-rolled `if (!env.X) throw` ladders.

---

## 2026-05-26 — Per-source origin guard runs in controller, not at CORS layer

**Decision:** Global CORS allows the union of all source origins. A second
check inside the create-order controller rejects mismatched (origin,
source_id) pairs.

**Rationale:** CORS can't see the request body, so it can't enforce the
relationship between the requesting origin and the chosen `source_id`. The
controller has both and can enforce it cleanly.
