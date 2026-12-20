import { env } from '../config/env.js';
import { ProcessingJobModel } from '../models/ProcessingJob.js';
import { logger } from '../utils/logger.js';
import { processDocumentJob } from './documentPipeline.js';

let workerTimer: NodeJS.Timeout | null = null;
let isDraining = false;

export async function enqueueDocumentProcessingJob(params: {
  ownerId: string;
  projectId: string;
  documentId: string;
}): Promise<string> {
  // Prevent duplicate queued/processing job for the same document (idempotent enqueue)
  const existing = await ProcessingJobModel.findOne({
    documentId: params.documentId,
    status: { $in: ['queued', 'processing'] },
  });
  if (existing) {
    return existing._id.toString();
  }

  const job = await ProcessingJobModel.create({
    ownerId: params.ownerId,
    projectId: params.projectId,
    documentId: params.documentId,
    status: 'queued',
    attempts: 0,
    maxAttempts: 3,
    currentStageIndex: 0,
  });

  // Trigger immediate background tick when in-process worker is active
  if (env.RUN_IN_PROCESS_WORKER && env.NODE_ENV !== 'test') {
    setImmediate(() => {
      void drainNextQueuedJob();
    });
  }

  return job._id.toString();
}

export async function drainNextQueuedJob(): Promise<boolean> {
  if (isDraining) return false;
  isDraining = true;

  try {
    const nextJob = await ProcessingJobModel.findOneAndUpdate(
      { status: 'queued' },
      {
        $set: { status: 'processing', lockedAt: new Date(), startedAt: new Date() },
        $inc: { attempts: 1 },
      },
      { sort: { createdAt: 1 }, new: true }
    );

    if (!nextJob) return false;

    await processDocumentJob(nextJob._id.toString());
    return true;
  } catch (err) {
    logger.error('Worker loop error', {
      error: err instanceof Error ? err.message : 'Unknown error',
    });
    return false;
  } finally {
    isDraining = false;
  }
}

export function startBackgroundWorker(): void {
  if (workerTimer) return;
  logger.info('Starting MongoDB document-processing job worker', {
    pollIntervalMs: env.WORKER_POLL_INTERVAL_MS,
  });
  workerTimer = setInterval(() => {
    void drainNextQueuedJob();
  }, env.WORKER_POLL_INTERVAL_MS);
}

export function stopBackgroundWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
    logger.info('Stopped background document worker');
  }
}
