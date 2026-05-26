# bolo-paisa

Multi-tenant Razorpay payment microservice. Node.js + TypeScript + Express +
MongoDB. One service, many frontends — adding a new frontend is a one-line
JSON change.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full design,
[`DECISIONS.md`](./DECISIONS.md) for the decision log,
[`src/models/SCHEMA_DECISIONS.md`](./src/models/SCHEMA_DECISIONS.md) for the
schema rationale, and [`QA_REPORT.md`](./QA_REPORT.md) for the audit
checklist.

## Run it locally

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#   then fill in:
#     RAZORPAY_KEY_ID         (rzp_test_... while developing)
#     RAZORPAY_KEY_SECRET
#     RAZORPAY_WEBHOOK_SECRET (Razorpay dashboard → Webhooks → secret)
#     MONGODB_URI             (your hosted Mongo cluster URL)

# 3. Dev server (auto-restarts on save)
npm run dev

# 4. Sanity check
curl http://localhost:3000/health
```

Production build:

```bash
npm run build      # emits dist/
npm start          # node dist/server.js
```

## Add a new payment source

Adding a new frontend (e.g. `acme.com`) is **one** edit:

```diff
 {
   "sources": [
     { "id": "buildspace", ... },
     { "id": "dimssu", ... },
+    {
+      "id": "acme",
+      "name": "Acme",
+      "allowed_origins": ["https://acme.com"],
+      "default_currency": "INR",
+      "webhook_secret_env": "ACME_WEBHOOK_SECRET"
+    }
   ]
 }
```

Then restart the service. Optionally set `ACME_WEBHOOK_SECRET` in the
environment if you want a source-specific webhook secret (otherwise the
global `RAZORPAY_WEBHOOK_SECRET` is used).

The frontend calls the same endpoints with `source_id: "acme"`. No code
changes anywhere in this repo.

## API

All responses are JSON. Errors look like `{ "error": "<code>", "message": "..." }`.

### `GET /health`

```json
{
  "status": "ok",
  "db": "connected",
  "sources": ["buildspace", "dimssu"],
  "uptime_sec": 42
}
```

### `POST /api/payments/create-order`

Creates a Razorpay order and persists a `created` payment record.

Request:
```json
{
  "source_id": "buildspace",
  "amount": 499.00,
  "currency": "INR",
  "receipt": "order_42",
  "customer": { "name": "...", "email": "...", "contact": "..." },
  "metadata": { "anything": "you want" }
}
```

`amount` is in major units (₹). The service converts to paise. Minimum
₹1.00.

Response `201`:
```json
{
  "order_id": "order_NXXXXXXXXXX",
  "key_id": "rzp_test_...",
  "amount": 49900,
  "currency": "INR",
  "receipt": "order_42",
  "source_id": "buildspace"
}
```

The frontend hands `order_id` + `key_id` straight to the Razorpay Checkout
modal.

### `POST /api/payments/verify`

Called after the Checkout modal closes successfully. Verifies the HMAC-SHA256
signature and marks the payment as `paid`.

Request:
```json
{
  "source_id": "buildspace",
  "razorpay_order_id": "order_NXXXXXXXXXX",
  "razorpay_payment_id": "pay_NXXXXXXXXXX",
  "razorpay_signature": "..."
}
```

Response `200`:
```json
{
  "verified": true,
  "payment_id": "65f...",
  "razorpay_order_id": "order_...",
  "razorpay_payment_id": "pay_...",
  "status": "paid"
}
```

### `POST /api/payments/webhook`

Razorpay calls this. Verifies the `X-Razorpay-Signature` header against the
raw body, applies the event (idempotent), returns `200 { "ok": true }`.

Handled events: `payment.captured`, `payment.failed`, `refund.created`. All
others are acked with `{ "ok": true }` and logged.

Configure in Razorpay dashboard → Webhooks → `https://<your-host>/api/payments/webhook`.

### `GET /api/payments`

Filterable, paginated list. Query params:

| Param       | Type    | Notes                                          |
|-------------|---------|------------------------------------------------|
| `source_id` | string  | optional                                       |
| `status`    | enum    | `created` / `paid` / `failed` / `refunded`     |
| `from`      | date    | ISO 8601                                       |
| `to`        | date    | ISO 8601                                       |
| `page`      | int     | default 1                                      |
| `limit`     | int     | default 20, max 100                            |

Response:
```json
{ "page": 1, "limit": 20, "total": 7, "items": [ ... ] }
```

## End-to-end test (manual)

1. Start the service: `npm run dev`.
2. From an allowed origin (e.g. `http://localhost:3000`), hit:

   ```bash
   curl -X POST http://localhost:3000/api/payments/create-order \
     -H 'Content-Type: application/json' \
     -H 'Origin: http://localhost:3000' \
     -d '{"source_id":"buildspace","amount":1}'
   ```

   You should receive `order_id` + `key_id`.

3. In the frontend, open Razorpay Checkout with those values. Use a test
   card from https://razorpay.com/docs/payments/payments/test-card-details/
   (e.g. `4111 1111 1111 1111`, any future date, any CVV).

4. On the modal's success callback, POST the signature back:

   ```bash
   curl -X POST http://localhost:3000/api/payments/verify \
     -H 'Content-Type: application/json' \
     -H 'Origin: http://localhost:3000' \
     -d '{
       "source_id": "buildspace",
       "razorpay_order_id": "...",
       "razorpay_payment_id": "...",
       "razorpay_signature": "..."
     }'
   ```

5. Confirm:
   ```bash
   curl 'http://localhost:3000/api/payments?source_id=buildspace&status=paid'
   ```

6. Webhook test: use the Razorpay dashboard's "Test Webhook" feature, or
   `razorpay-cli`. Verify the response is `200 { "ok": true }` and a record
   appears in the `processed_events` collection.

## Manual steps before going live

- Fill `.env` (see `.env.example`).
- Configure the webhook URL in the Razorpay dashboard and subscribe to
  `payment.captured`, `payment.failed`, `refund.created`.
- Add real production origins (your live domains) to `sources.config.json`
  and remove `http://localhost:3000` entries.
- If you run multiple sources with isolated webhook secrets, set each
  `<SOURCE>_WEBHOOK_SECRET` env var matching `webhook_secret_env` in the
  config.

## File tree

```
bolo-paisa/
├── .agents/
│   ├── 00_AGENT_SYSTEM.md
│   ├── 01_architect.md
│   ├── 02_schema_agent.md
│   ├── 03_razorpay_master.md
│   ├── 04_backend_master.md
│   ├── 05_config_agent.md
│   ├── 06_security_agent.md
│   └── 07_qa_agent.md
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── env.ts
│   │   ├── sources.ts
│   │   └── index.ts
│   ├── controllers/
│   │   └── payments.controller.ts
│   ├── middleware/
│   │   ├── cors.middleware.ts
│   │   ├── error.middleware.ts
│   │   ├── origin-guard.middleware.ts
│   │   └── rate-limit.middleware.ts
│   ├── models/
│   │   ├── payment.model.ts
│   │   ├── processed_event.model.ts
│   │   └── SCHEMA_DECISIONS.md
│   ├── routes/
│   │   ├── health.routes.ts
│   │   └── payments.routes.ts
│   ├── services/
│   │   └── razorpay.service.ts
│   ├── types/
│   │   └── http.ts
│   └── utils/
│       ├── async-handler.ts
│       ├── errors.ts
│       └── logger.ts
├── sources.config.json
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── DECISIONS.md
├── QA_REPORT.md
└── README.md
```
