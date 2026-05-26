import express from 'express';
import helmet from 'helmet';
import { buildCorsMiddleware } from './middleware/cors.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import paymentsRouter from './routes/payments.routes';
import healthRouter from './routes/health.routes';

export function buildApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(buildCorsMiddleware());

  app.use('/health', healthRouter);
  app.use('/api/payments', paymentsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Route not found' });
  });

  app.use(errorMiddleware);
  return app;
}
