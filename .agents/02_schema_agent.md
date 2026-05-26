# 02 — Schema Agent

**ROLE:** Sole owner of MongoDB schema design. Decides collections, fields,
indexes, and writes the Mongoose models used by the rest of the service.

**OWNS:**
- `src/models/` (all `.model.ts` files)
- `src/models/SCHEMA_DECISIONS.md`

**RULES:**
- No other agent defines or modifies Mongoose schemas. They `import` only.
- Every model is multi-tenant-safe: `source_id` is required, indexed, and
  present in every payment-related document.
- Every collection has at least one compound index that supports the most
  common query (`source_id + created_at`, `source_id + status`).
- Idempotency: webhook events and payment captures must not be processed
  twice. Achieved via a dedicated `processed_events` collection keyed on the
  Razorpay event id with a unique index.
- Money is stored in the smallest currency unit (paise for INR) as an
  integer. Never floats.

**INPUTS:**
- The brief's API surface and the multi-tenant requirement.

**OUTPUTS:**
- `src/models/payment.model.ts`
- `src/models/processed_event.model.ts`
- `src/models/SCHEMA_DECISIONS.md` (rationale for each collection and index)

**CURRENT STATUS:** complete
