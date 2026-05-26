# Schema Decisions

## Collections

### `payments`

| Field                 | Type     | Notes                                                  |
|-----------------------|----------|--------------------------------------------------------|
| `source_id`           | string   | Required, indexed. The tenant.                         |
| `razorpay_order_id`   | string   | Required, **unique**. Set on creation.                 |
| `razorpay_payment_id` | string?  | Set after capture / verify.                            |
| `amount_paise`        | number   | Integer, smallest currency unit.                       |
| `currency`            | string   | ISO 4217. Defaults to source default (usually `INR`).  |
| `status`              | enum     | `created` → `paid` → (`refunded`) / `failed`           |
| `receipt`             | string   | Our internal reference; mirrors Razorpay's `receipt`.  |
| `customer`            | object?  | `{ name?, email?, contact? }` — optional.              |
| `metadata`            | object?  | Free-form key/value bag the caller can attach.         |
| `error_code`          | string?  | Razorpay error code when `status='failed'`.            |
| `error_description`   | string?  | Razorpay description when `status='failed'`.           |
| `refund_id`           | string?  | Set on `refund.created`.                               |
| `captured_at`         | Date?    | Set on `payment.captured`.                             |
| `created_at`          | Date     | Mongoose timestamps.                                   |
| `updated_at`          | Date     | Mongoose timestamps.                                   |

**Indexes**
- `{ razorpay_order_id: 1 }` unique — primary lookup from verify/webhook.
- `{ source_id: 1, created_at: -1 }` — feeds the list endpoint.
- `{ source_id: 1, status: 1 }` — feeds dashboard filters.

**Why a single payments collection rather than per-source?**
Mongoose makes per-source collections awkward (dynamic model names) and the
expected total volume is small. A single collection with `source_id` indexes
serves every query cheaply.

### `processed_events`

| Field        | Type   | Notes                                       |
|--------------|--------|---------------------------------------------|
| `event_id`   | string | Razorpay event id. **Unique** index.        |
| `type`       | string | e.g. `payment.captured`                     |
| `received_at`| Date   | Default `Date.now`.                         |

**Why a separate collection?**
Webhook idempotency must survive replay even if the payment doc itself
hasn't been updated yet (e.g. the previous attempt crashed mid-write). A
dedicated table with a unique index gives a single source of truth for
"have we seen this event id." The unique index also gives us safe
concurrency: two workers racing on the same event get one winner via
`E11000`.

**Why not TTL?**
Long-term retention is useful for audit. The collection is tiny — one
small document per webhook — so no TTL needed.

## Conventions

- Mongoose timestamps are renamed to `created_at` / `updated_at` for
  consistency with the rest of the schema.
- All amounts everywhere are integer paise. Conversion to/from rupees
  happens only at the HTTP boundary.
- `metadata` is `Mixed` typed and never indexed. It's caller-defined and
  should not drive queries.
