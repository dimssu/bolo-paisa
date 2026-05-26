# Architecture — bolo-paisa

A standalone, multi-tenant Razorpay payment microservice.

## Goals

1. One service can serve many independent frontends (buildspace.so,
   dimssu.com, …).
2. Adding a new frontend is a config-only operation: append one entry to
   `sources.config.json` and restart.
3. Razorpay secrets never leak. Signature verification is constant-time.
   Webhooks are idempotent.
4. Boot is fail-fast: invalid env or invalid config crashes before the
   listener opens.

## Stack

| Layer       | Choice                                |
|-------------|---------------------------------------|
| Runtime     | Node.js 20+                           |
| Language    | TypeScript 5, `strict: true`          |
| HTTP        | Express 4                             |
| DB          | MongoDB via Mongoose 8                |
| Razorpay    | Official `razorpay` npm SDK          |
| Validation  | Zod                                   |
| Security    | helmet, express-rate-limit, cors      |
| Dev runner  | `tsx watch` (no transpile step)       |
| Build       | `tsc` → `dist/`                       |

## Folder Layout

```
bolo-paisa/
├── .agents/                       ← agent specs (source of truth)
├── src/
│   ├── config/
│   │   ├── env.ts                 ← Zod-validated env
│   │   ├── sources.ts             ← loads + validates sources.config.json
│   │   └── index.ts
│   ├── models/
│   │   ├── payment.model.ts
│   │   ├── processed_event.model.ts
│   │   └── SCHEMA_DECISIONS.md
│   ├── services/
│   │   └── razorpay.service.ts    ← ONLY file that touches the SDK
│   ├── middleware/
│   │   ├── cors.middleware.ts
│   │   ├── origin-guard.middleware.ts
│   │   ├── rate-limit.middleware.ts
│   │   └── error.middleware.ts
│   ├── controllers/
│   │   └── payments.controller.ts
│   ├── routes/
│   │   ├── payments.routes.ts
│   │   └── health.routes.ts
│   ├── utils/
│   │   ├── async-handler.ts
│   │   ├── logger.ts
│   │   └── errors.ts
│   ├── types/
│   │   └── http.ts
│   ├── app.ts
│   └── server.ts
├── sources.config.json
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── DECISIONS.md
├── QA_REPORT.md
└── README.md
```

## Request Lifecycle

### Create order

```
client (buildspace.so)
  └─POST /api/payments/create-order { source_id, amount, currency }
        ├─ helmet
        ├─ cors (global allowlist)
        ├─ rate-limit
        ├─ json body parser
        ├─ controller:
        │     ├─ Zod validate body
        │     ├─ getSource(source_id)  → 400 if unknown
        │     ├─ origin-guard: req.headers.origin ∈ source.allowed_origins
        │     ├─ razorpay.createOrder({ amount_paise, currency, receipt })
        │     ├─ Payment.create({ source_id, razorpay_order_id, ... status: created })
        │     └─ respond { order_id, amount, currency, key_id }
```

### Verify

```
POST /api/payments/verify { source_id, razorpay_order_id, razorpay_payment_id, razorpay_signature }
  ├─ razorpay.verifyPaymentSignature(...)  → 400 on mismatch
  ├─ Payment.findOneAndUpdate({ razorpay_order_id }, { status: 'paid', razorpay_payment_id, ... })
  └─ respond { verified: true, payment_id }
```

### Webhook

```
POST /api/payments/webhook  (RAW body, no JSON parser before this)
  ├─ razorpay.verifyWebhookSignature(rawBody, signature)
  ├─ ProcessedEvent.findOne({ event_id })  → if exists, return 200 (idempotent ack)
  ├─ switch(event):
  │     payment.captured  → Payment.update(status=paid, captured_at)
  │     payment.failed    → Payment.update(status=failed, error_*)
  │     refund.created    → Payment.update(status=refunded, refund_id)
  ├─ ProcessedEvent.create({ event_id, type })
  └─ respond 200
```

## Security Posture

1. **Global CORS** rejects unknown origins before the route handler runs.
2. **Per-source origin guard** runs inside the controller: a globally-allowed
   origin can only create orders for sources that list it.
3. **Signature verification** uses `crypto.timingSafeEqual`.
4. **Rate limit** 60/min per IP on `/api/payments/*` (webhook excluded).
5. **Secret hygiene**: `RAZORPAY_KEY_SECRET` is read only inside
   `razorpay.service.ts`. The error middleware redacts any string containing
   the secret before logging or responding.
6. **Boot validation**: env and config are validated with Zod; failure exits
   the process with a clear message.

## Multi-tenancy Model

Every payment document carries `source_id`. The `Payment` collection has a
compound index on `(source_id, created_at)` and `(source_id, status)`.

There is **no** sources MongoDB collection. Sources live in
`sources.config.json` and are loaded into memory at boot. Rationale: the set
of frontends is small, changes rarely, and is part of the deployable
artifact — putting it in a JSON file makes adding a source a single PR with
no migration.

## Process Model

A single Node process. Stateless except for the in-memory source registry.
Horizontally scalable behind any load balancer. Webhook idempotency lives in
MongoDB, so multiple instances are safe.
