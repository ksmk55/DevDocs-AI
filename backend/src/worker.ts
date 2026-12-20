import { connectDatabase, disconnectDatabase } from './config/database.js';
import { startBackgroundWorker, stopBackgroundWorker } from './jobs/jobQueue.js';
import { logger } from './utils/logger.js';

async function startStandaloneWorker() {
  await connectDatabase();
  startBackgroundWorker();
  logger.info('Standalone DevDocs AI worker ready');

  const shutdown = async (signal: string) => {
    logger.info(`Worker received ${signal}, stopping...`);
    stopBackgroundWorker();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startStandaloneWorker().catch((err) => {
  logger.error('Standalone worker crashed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
