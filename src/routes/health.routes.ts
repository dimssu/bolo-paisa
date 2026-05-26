import { Router } from 'express';
import mongoose from 'mongoose';
import { listSources } from '../config/sources';

const router = Router();

router.get('/', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStateName: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  res.json({
    status: dbState === 1 ? 'ok' : 'degraded',
    db: dbStateName[dbState] ?? 'unknown',
    sources: listSources().map((s) => s.id),
    uptime_sec: Math.round(process.uptime()),
  });
});

export default router;
