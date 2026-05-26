import cors, { type CorsOptions } from 'cors';
import type { RequestHandler } from 'express';
import { getOriginsAllowlist } from '../config/sources';

export function buildCorsMiddleware(): RequestHandler {
  const allowlist = new Set(getOriginsAllowlist());

  const options: CorsOptions = {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowlist.has(origin)) return cb(null, true);
      return cb(new Error(`Origin not allowed: ${origin}`));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature'],
    credentials: false,
    maxAge: 600,
  };

  return cors(options);
}
