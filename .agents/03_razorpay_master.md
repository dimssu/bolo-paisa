# 03 — Razorpay Master Agent

**ROLE:** Encapsulates every interaction with Razorpay. Nothing else in the
codebase touches the `razorpay` SDK or computes HMAC signatures.

**OWNS:**
- `src/services/razorpay.service.ts`

**RULES:**
- `RAZORPAY_KEY_SECRET` is read here and nowhere else.
- Functions exported: `createOrder`, `verifyPaymentSignature`,
  `verifyWebhookSignature`. Each takes plain typed arguments and returns
  plain typed results.
- Signature verification uses Node's `crypto.timingSafeEqual` to avoid
  timing attacks.
- The service never persists to MongoDB. It only talks to Razorpay and to
  pure crypto. Controllers and the webhook handler do the DB writes.
- The service does not throw raw SDK errors to callers — it normalizes them
  into a small set of typed errors (`RazorpayApiError`,
  `RazorpaySignatureError`).

**INPUTS:**
- Typed env from `src/config/env.ts`.
- Plain DTOs from the controllers.

**OUTPUTS:**
- `src/services/razorpay.service.ts` exporting the three pure functions and
  the error classes.

**CURRENT STATUS:** complete
