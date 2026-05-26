import { env } from '../config/env';

type Level = 'info' | 'warn' | 'error' | 'debug';

const SECRET_PATTERNS: string[] = [
  env.RAZORPAY_KEY_SECRET,
  env.RAZORPAY_WEBHOOK_SECRET,
].filter((v): v is string => Boolean(v && v.length >= 6));

function redact(input: unknown): unknown {
  if (typeof input === 'string') {
    let out = input;
    for (const s of SECRET_PATTERNS) {
      if (out.includes(s)) out = out.split(s).join('***REDACTED***');
    }
    return out;
  }
  if (input && typeof input === 'object') {
    if (Array.isArray(input)) return input.map(redact);
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      result[k] = redact(v);
    }
    return result;
  }
  return input;
}

function emit(level: Level, msg: string, meta?: unknown): void {
  const line = {
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta !== undefined ? { meta: redact(meta) } : {}),
  };
  const out = JSON.stringify(line);
  if (level === 'error') console.error(out);
  else if (level === 'warn') console.warn(out);
  else console.log(out);
}

export const logger = {
  info: (msg: string, meta?: unknown) => emit('info', msg, meta),
  warn: (msg: string, meta?: unknown) => emit('warn', msg, meta),
  error: (msg: string, meta?: unknown) => emit('error', msg, meta),
  debug: (msg: string, meta?: unknown) => {
    if (env.NODE_ENV !== 'production') emit('debug', msg, meta);
  },
};
