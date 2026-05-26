import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env';
import { getSource } from '../config/sources';
import { RazorpayApiError, RazorpaySignatureError } from '../utils/errors';

const client = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

export interface CreateOrderInput {
  amount_paise: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface CreateOrderResult {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  if (!Number.isInteger(input.amount_paise) || input.amount_paise < 100) {
    throw new RazorpayApiError('amount_paise must be an integer >= 100');
  }
  try {
    const order = await client.orders.create({
      amount: input.amount_paise,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes,
    });
    return {
      id: String(order.id),
      amount: Number(order.amount),
      currency: String(order.currency),
      receipt: String(order.receipt ?? input.receipt),
      status: String(order.status),
      created_at: Number(order.created_at),
    };
  } catch (err) {
    throw new RazorpayApiError('Failed to create Razorpay order', err);
  }
}

/**
 * Constant-time verification of the signature returned by Checkout after
 * a successful payment. Signature = HMAC_SHA256(order_id + '|' + payment_id, key_secret).
 */
export function verifyPaymentSignature(args: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): void {
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${args.razorpay_order_id}|${args.razorpay_payment_id}`)
    .digest('hex');

  if (!safeEqualHex(expected, args.razorpay_signature)) {
    throw new RazorpaySignatureError();
  }
}

/**
 * Verifies the X-Razorpay-Signature header on an incoming webhook against
 * the raw request body. Selects the per-source webhook secret if the source
 * registers one; otherwise falls back to the global RAZORPAY_WEBHOOK_SECRET.
 */
export function verifyWebhookSignature(args: {
  rawBody: Buffer | string;
  signature: string;
  sourceId?: string;
}): void {
  const secret = resolveWebhookSecret(args.sourceId);
  const body = Buffer.isBuffer(args.rawBody) ? args.rawBody : Buffer.from(args.rawBody, 'utf8');
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  if (!safeEqualHex(expected, args.signature)) {
    throw new RazorpaySignatureError('Webhook signature mismatch');
  }
}

export function getKeyId(): string {
  return env.RAZORPAY_KEY_ID;
}

function resolveWebhookSecret(sourceId?: string): string {
  if (sourceId) {
    const src = getSource(sourceId);
    if (src?.webhook_secret_env) {
      const override = process.env[src.webhook_secret_env];
      if (override && override.length > 0) return override;
    }
  }
  return env.RAZORPAY_WEBHOOK_SECRET;
}

function safeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}
