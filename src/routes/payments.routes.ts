import { Router, json, raw } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { originGuard } from '../middleware/origin-guard.middleware';
import { paymentsRateLimiter } from '../middleware/rate-limit.middleware';
import {
  createOrderHandler,
  verifyHandler,
  webhookHandler,
  listPaymentsHandler,
} from '../controllers/payments.controller';

const router = Router();

// Webhook FIRST so its `raw` body parser wins over the JSON parser below.
// We stash the raw buffer on req for signature verification, then continue.
router.post(
  '/webhook',
  raw({ type: '*/*', limit: '1mb' }),
  (req, _res, next) => {
    (req as { rawBody?: Buffer }).rawBody = req.body as Buffer;
    next();
  },
  asyncHandler(webhookHandler),
);

// All other endpoints use JSON.
router.use(json({ limit: '100kb' }));

router.post(
  '/create-order',
  paymentsRateLimiter,
  originGuard,
  asyncHandler(createOrderHandler),
);

router.post(
  '/verify',
  paymentsRateLimiter,
  originGuard,
  asyncHandler(verifyHandler),
);

router.get('/', paymentsRateLimiter, asyncHandler(listPaymentsHandler));

export default router;
