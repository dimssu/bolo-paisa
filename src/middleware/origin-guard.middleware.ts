import type { RequestHandler } from 'express';
import { isOriginAllowedForSource, getSource } from '../config/sources';
import { HttpError } from '../utils/errors';

/**
 * Per-source origin enforcement. Runs after CORS and after the request body
 * has been parsed. Reads `source_id` from req.body (POST) or req.query (GET).
 *
 * Skip in non-production for non-browser clients (no Origin header) — useful
 * for curl/Postman during development. In production, Origin is required.
 */
export const originGuard: RequestHandler = (req, _res, next) => {
  const sourceId =
    (req.body && typeof req.body === 'object' && (req.body as { source_id?: unknown }).source_id) ||
    req.query.source_id;

  if (typeof sourceId !== 'string' || sourceId.length === 0) {
    return next(new HttpError(400, 'missing_source_id', 'source_id is required'));
  }

  const src = getSource(sourceId);
  if (!src) {
    return next(new HttpError(400, 'unknown_source', `Unknown source_id: ${sourceId}`));
  }

  const origin = req.headers.origin;
  if (!origin) {
    if (process.env.NODE_ENV === 'production') {
      return next(new HttpError(403, 'origin_required', 'Origin header is required'));
    }
    return next();
  }

  if (!isOriginAllowedForSource(origin, sourceId)) {
    return next(
      new HttpError(
        403,
        'origin_not_allowed_for_source',
        `Origin ${origin} is not allowed for source ${sourceId}`,
      ),
    );
  }

  return next();
};
