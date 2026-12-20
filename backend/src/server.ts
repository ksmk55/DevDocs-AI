import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startBackgroundWorker, stopBackgroundWorker } from './jobs/jobQueue.js';
import { UserModel } from './models/User.js';
import { ensureDemoWorkspaceSeeded } from './scripts/seed.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDatabase();

  if ((await UserModel.countDocuments()) === 0) {
    await ensureDemoWorkspaceSeeded().catch((err) => {
      logger.warn('Auto-seed skipped due to error', {
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('DevDocs AI backend listening', {
      port: env.PORT,
      env: env.NODE_ENV,
      aiProvider: env.AI_PRIMARY_PROVIDER,
    });
  });

  if (env.RUN_IN_PROCESS_WORKER) {
    startBackgroundWorker();
  }

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    stopBackgroundWorker();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start DevDocs AI backend', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
