import mongoose from 'mongoose';
import { env } from './config/env';
import { loadSources } from './config/sources';
import { buildApp } from './app';
import { logger } from './utils/logger';

async function main(): Promise<void> {
  loadSources();

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10_000,
    });
  } catch (err) {
    logger.error('mongo_connect_failed', {
      message: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  }

  logger.info('mongo_connected');

  const app = buildApp();
  const server = app.listen(env.PORT, () => {
    logger.info('server_started', { port: env.PORT, env: env.NODE_ENV });
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info('shutdown_signal', { signal });
    server.close(() => {
      mongoose
        .disconnect()
        .catch((err) =>
          logger.error('mongo_disconnect_error', {
            message: err instanceof Error ? err.message : String(err),
          }),
        )
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('boot_failed', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
