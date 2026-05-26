import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError, RazorpayApiError, RazorpaySignatureError } from '../utils/errors';
import { logger } from '../utils/logger';

export const errorMiddleware: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.code, message: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'validation_error',
      message: 'Invalid request body',
      details: err.issues.map((i) => ({ path: i.path, message: i.message })),
    });
  }

  if (err instanceof RazorpaySignatureError) {
    logger.warn('signature_mismatch', { path: req.path, ip: req.ip });
    return res.status(400).json({ error: 'signature_mismatch', message: 'Invalid signature' });
  }

  if (err instanceof RazorpayApiError) {
    logger.error('razorpay_api_error', { message: err.message });
    return res.status(502).json({
      error: 'razorpay_api_error',
      message: 'Upstream payment provider error',
    });
  }

  if (err instanceof Error && /not allowed/i.test(err.message)) {
    return res.status(403).json({ error: 'cors_rejected', message: 'Origin not allowed' });
  }

  logger.error('unhandled_error', {
    message: err instanceof Error ? err.message : String(err),
    path: req.path,
  });
  return res.status(500).json({ error: 'internal_error', message: 'Something went wrong' });
};
