import type { Request, Response } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Payment } from '../models/payment.model';
import { ProcessedEvent } from '../models/processed_event.model';
import { getSource } from '../config/sources';
import {
  createOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  getKeyId,
} from '../services/razorpay.service';
import { HttpError } from '../utils/errors';
import { logger } from '../utils/logger';

const CreateOrderBody = z.object({
  source_id: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().length(3).optional(),
  receipt: z.string().min(1).max(40).optional(),
  customer: z
    .object({
      name: z.string().min(1).max(120).optional(),
      email: z.string().email().optional(),
      contact: z.string().min(5).max(20).optional(),
    })
    .optional(),
  metadata: z.record(z.unknown()).optional(),
});

export async function createOrderHandler(req: Request, res: Response): Promise<void> {
  const body = CreateOrderBody.parse(req.body);

  const source = getSource(body.source_id);
  if (!source) throw new HttpError(400, 'unknown_source', 'Unknown source_id');

  const amountPaise = Math.round(body.amount * 100);
  if (!Number.isInteger(amountPaise) || amountPaise < 100) {
    throw new HttpError(400, 'invalid_amount', 'amount must be >= 1.00');
  }

  const currency = body.currency ?? source.default_currency;
  const receipt = body.receipt ?? `r_${Date.now().toString(36)}`;

  const order = await createOrder({
    amount_paise: amountPaise,
    currency,
    receipt,
    notes: { source_id: source.id },
  });

  await Payment.create({
    source_id: source.id,
    razorpay_order_id: order.id,
    amount_paise: amountPaise,
    currency,
    receipt,
    status: 'created',
    customer: body.customer,
    metadata: body.metadata,
  });

  res.status(201).json({
    order_id: order.id,
    key_id: getKeyId(),
    amount: amountPaise,
    currency,
    receipt,
    source_id: source.id,
  });
}

const VerifyBody = z.object({
  source_id: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function verifyHandler(req: Request, res: Response): Promise<void> {
  const body = VerifyBody.parse(req.body);

  const source = getSource(body.source_id);
  if (!source) throw new HttpError(400, 'unknown_source', 'Unknown source_id');

  verifyPaymentSignature({
    razorpay_order_id: body.razorpay_order_id,
    razorpay_payment_id: body.razorpay_payment_id,
    razorpay_signature: body.razorpay_signature,
  });

  const updated = await Payment.findOneAndUpdate(
    { razorpay_order_id: body.razorpay_order_id, source_id: source.id },
    {
      $set: {
        razorpay_payment_id: body.razorpay_payment_id,
        status: 'paid',
        captured_at: new Date(),
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new HttpError(404, 'payment_not_found', 'No payment matched the provided order id');
  }

  res.json({
    verified: true,
    payment_id: String(updated._id),
    razorpay_order_id: updated.razorpay_order_id,
    razorpay_payment_id: updated.razorpay_payment_id,
    status: updated.status,
  });
}

export async function webhookHandler(req: Request, res: Response): Promise<void> {
  const signature = req.header('x-razorpay-signature');
  if (!signature) {
    throw new HttpError(400, 'missing_signature', 'X-Razorpay-Signature header is required');
  }

  const rawBody: Buffer | undefined = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) {
    throw new HttpError(500, 'webhook_misconfigured', 'Raw body not captured for webhook');
  }

  let parsed: WebhookPayload;
  try {
    parsed = JSON.parse(rawBody.toString('utf8')) as WebhookPayload;
  } catch {
    throw new HttpError(400, 'invalid_payload', 'Webhook payload is not valid JSON');
  }

  const sourceId = parsed.payload?.payment?.entity?.notes?.source_id;

  verifyWebhookSignature({ rawBody, signature, sourceId });

  const eventId =
    (req.header('x-razorpay-event-id') as string | undefined) ??
    `${parsed.event}:${parsed.payload?.payment?.entity?.id ?? ''}:${parsed.created_at ?? ''}`;

  try {
    await ProcessedEvent.create({ event_id: eventId, type: parsed.event });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      logger.info('webhook_replay_ignored', { event_id: eventId, type: parsed.event });
      res.status(200).json({ ok: true, idempotent: true });
      return;
    }
    throw err;
  }

  await applyWebhookEvent(parsed);

  res.status(200).json({ ok: true });
}

const ListQuery = z.object({
  source_id: z.string().min(1).optional(),
  status: z.enum(['created', 'paid', 'failed', 'refunded']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export async function listPaymentsHandler(req: Request, res: Response): Promise<void> {
  const q = ListQuery.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (q.source_id) filter.source_id = q.source_id;
  if (q.status) filter.status = q.status;
  if (q.from || q.to) {
    const range: Record<string, Date> = {};
    if (q.from) range.$gte = q.from;
    if (q.to) range.$lte = q.to;
    filter.created_at = range;
  }

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ created_at: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  res.json({
    page: q.page,
    limit: q.limit,
    total,
    items,
  });
}

// ---------- helpers ----------

interface WebhookPayload {
  event: string;
  created_at?: number;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        error_code?: string;
        error_description?: string;
        notes?: { source_id?: string };
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        notes?: { source_id?: string };
      };
    };
  };
}

async function applyWebhookEvent(payload: WebhookPayload): Promise<void> {
  switch (payload.event) {
    case 'payment.captured': {
      const e = payload.payload?.payment?.entity;
      if (!e?.order_id || !e?.id) return;
      await Payment.findOneAndUpdate(
        { razorpay_order_id: e.order_id },
        {
          $set: {
            status: 'paid',
            razorpay_payment_id: e.id,
            captured_at: new Date(),
          },
        },
      );
      return;
    }
    case 'payment.failed': {
      const e = payload.payload?.payment?.entity;
      if (!e?.order_id) return;
      await Payment.findOneAndUpdate(
        { razorpay_order_id: e.order_id },
        {
          $set: {
            status: 'failed',
            razorpay_payment_id: e.id,
            error_code: e.error_code,
            error_description: e.error_description,
          },
        },
      );
      return;
    }
    case 'refund.created': {
      const r = payload.payload?.refund?.entity;
      if (!r?.payment_id) return;
      await Payment.findOneAndUpdate(
        { razorpay_payment_id: r.payment_id },
        {
          $set: {
            status: 'refunded',
            refund_id: r.id,
          },
        },
      );
      return;
    }
    default:
      logger.info('webhook_event_ignored', { event: payload.event });
  }
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    err instanceof mongoose.mongo.MongoServerError && (err as { code?: number }).code === 11000
  );
}
