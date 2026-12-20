import { getActiveEmbeddingConfig } from '../config/env.js';
import { chunkDocumentText } from '../document-processing/chunkText.js';
import { cleanExtractedText } from '../document-processing/cleanText.js';
import { extractDocumentText } from '../document-processing/extractText.js';
import { getEmbeddingProvider } from '../embeddings/embeddingProvider.js';
import { AIUsageRecordModel } from '../models/AIUsageRecord.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { ProcessingJobModel } from '../models/ProcessingJob.js';
import { ProjectModel } from '../models/Project.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { storageAdapter } from '../storage/storageAdapter.js';
import type { ProcessingStageItem, ProcessingStageKey } from '../types/index.js';
import { ConflictError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const PIPELINE_STAGES: Array<{
  key: ProcessingStageKey;
  label: string;
  description: string;
}> = [
  {
    key: 'file_received',
    label: 'File received',
    description: 'Validated file extension, MIME type, size limit, and storage persistence.',
  },
  {
    key: 'text_extraction',
    label: 'Text extraction',
    description: 'Extracted raw text and structural metadata from document payload.',
  },
  {
    key: 'text_cleaning',
    label: 'Text cleaning',
    description: 'Normalized whitespace, stripped control bytes, and masked secret patterns.',
  },
  {
    key: 'chunk_generation',
    label: 'Chunk generation',
    description: 'Split text into overlapping semantic sections with heading and page metadata.',
  },
  {
    key: 'embedding_generation',
    label: 'Embedding generation',
    description: 'Generated dense vector embeddings via configured AI embedding provider.',
  },
  {
    key: 'vector_indexing',
    label: 'Vector indexing',
    description: 'Stored document chunks and embedding vectors in MongoDB.',
  },
  {
    key: 'completed',
    label: 'Completed',
    description: 'Document indexed and ready for retrieval and citations.',
  },
];

export function createInitialStages(): ProcessingStageItem[] {
  const now = new Date().toISOString();
  return PIPELINE_STAGES.map((s, idx) => ({
    ...s,
    state: idx === 0 ? 'completed' : 'pending',
    timestamp: idx === 0 ? now : undefined,
  }));
}

async function advanceDocumentStage(
  documentId: string,
  jobId: string,
  stageIndex: number,
  state: 'in_progress' | 'completed' | 'failed',
  detail?: string
): Promise<void> {
  const doc = await DocumentModel.findById(documentId);
  if (!doc) return;

  const now = new Date().toISOString();
  const stages: ProcessingStageItem[] =
    doc.stages.length === PIPELINE_STAGES.length
      ? doc.stages.map((s) => ({
          key: s.key,
          label: s.label,
          description: s.description,
          state: s.state,
          timestamp: s.timestamp,
          detail: s.detail,
        }))
      : createInitialStages();

  for (let i = 0; i < stages.length; i += 1) {
    if (i < stageIndex) {
      stages[i].state = 'completed';
      stages[i].timestamp = stages[i].timestamp ?? now;
    } else if (i === stageIndex) {
      stages[i].state = state;
      stages[i].timestamp = now;
      if (detail) stages[i].detail = detail;
    } else {
      stages[i].state = 'pending';
      stages[i].timestamp = undefined;
      stages[i].detail = undefined;
    }
  }

  await Promise.all([
    DocumentModel.findByIdAndUpdate(documentId, {
      currentStageIndex: stageIndex,
      stages,
      status: state === 'failed' ? 'Failed' : stageIndex === 6 && state === 'completed' ? 'Indexed' : 'Processing',
      ...(state === 'failed' && detail ? { errorMessage: detail } : {}),
    }),
    ProcessingJobModel.findByIdAndUpdate(jobId, {
      currentStageIndex: stageIndex,
    }),
  ]);
}

export async function processDocumentJob(jobId: string): Promise<void> {
  const job = await ProcessingJobModel.findById(jobId);
  if (!job) return;

  const doc = await DocumentModel.findById(job.documentId);
  if (!doc) {
    await ProcessingJobModel.findByIdAndUpdate(jobId, {
      status: 'failed',
      errorMessage: 'Referenced document no longer exists.',
      completedAt: new Date(),
    });
    return;
  }

  const project = await ProjectModel.findById(doc.projectId);
  let activeStage = 1;

  try {
    await DocumentModel.findByIdAndUpdate(doc._id, {
      status: 'Processing',
      errorMessage: undefined,
    });

    // Stage 2: Text extraction
    activeStage = 1;
    await advanceDocumentStage(doc._id.toString(), jobId, 1, 'in_progress');
    const buffer = await storageAdapter.readBuffer(doc.storageKey);
    const extracted = await extractDocumentText(buffer, doc.fileType);
    await advanceDocumentStage(doc._id.toString(), jobId, 1, 'completed');

    // Stage 3: Text cleaning
    activeStage = 2;
    await advanceDocumentStage(doc._id.toString(), jobId, 2, 'in_progress');
    const cleaned = cleanExtractedText(extracted.text, true);
    const displayClean = cleaned.replace(/\f+/g, '\n\n').trim();
    await DocumentModel.findByIdAndUpdate(doc._id, {
      pageCount: extracted.pageCount ?? doc.pageCount,
      extractedPreview: displayClean.slice(0, 400),
      rawContent: displayClean.slice(0, 200000),
    });
    await advanceDocumentStage(doc._id.toString(), jobId, 2, 'completed');

    // Stage 4: Chunk generation
    activeStage = 3;
    await advanceDocumentStage(doc._id.toString(), jobId, 3, 'in_progress');
    const chunks = chunkDocumentText(cleaned, {
      filename: doc.filename,
      fileType: doc.fileType,
      targetTokens: project?.defaultChunkSize ?? 512,
      overlapTokens: project?.defaultOverlap ?? 64,
    });
    await advanceDocumentStage(
      doc._id.toString(),
      jobId,
      3,
      'completed',
      `Generated ${chunks.length} chunk(s).`
    );

    // Stage 5: Embedding generation
    activeStage = 4;
    await advanceDocumentStage(doc._id.toString(), jobId, 4, 'in_progress');
    const activeConfig = getActiveEmbeddingConfig();
    const conflictDim = await documentRepository.checkProjectEmbeddingDimensionConflict(
      doc.projectId.toString(),
      activeConfig.dimension
    );
    if (conflictDim !== null) {
      throw new ConflictError(
        `Embedding dimension conflict: existing project vectors have dimension ${conflictDim}, configured model outputs ${activeConfig.dimension}.`,
        'EMBEDDING_DIMENSION_CONFLICT'
      );
    }

    const embedder = getEmbeddingProvider();
    const embedResult = await embedder.embedTexts(chunks.map((c) => c.content));

    await AIUsageRecordModel.create({
      ownerId: doc.ownerId,
      projectId: doc.projectId,
      provider: embedResult.provider,
      model: embedResult.model,
      operation: 'embedding',
      promptTokens: embedResult.totalTokens,
      totalTokens: embedResult.totalTokens,
      latencyMs: embedResult.latencyMs,
      status: 'success',
    });
    await advanceDocumentStage(doc._id.toString(), jobId, 4, 'completed');

    // Stage 6: Vector indexing in MongoDB (atomic replacement of old chunks for idempotency)
    activeStage = 5;
    await advanceDocumentStage(doc._id.toString(), jobId, 5, 'in_progress');
    await documentRepository.deleteChunksForDocument(doc._id.toString(), doc.ownerId.toString());

    await DocumentChunkModel.insertMany(
      chunks.map((chunk, idx) => ({
        ownerId: doc.ownerId,
        projectId: doc.projectId,
        documentId: doc._id,
        chunkIndex: chunk.chunkIndex,
        sectionHeading: chunk.sectionHeading,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        tokenCount: chunk.tokenCount,
        charCount: chunk.charCount,
        embedding: embedResult.vectors[idx],
        embeddingModel: embedResult.model,
        embeddingDimension: embedResult.dimension,
      }))
    );
    await advanceDocumentStage(doc._id.toString(), jobId, 5, 'completed');

    // Stage 7: Completed
    activeStage = 6;
    await DocumentModel.findByIdAndUpdate(doc._id, {
      chunkCount: chunks.length,
      errorMessage: undefined,
    });
    await advanceDocumentStage(doc._id.toString(), jobId, 6, 'completed');
    await ProjectModel.findByIdAndUpdate(doc.projectId, { recentActivityAt: new Date() });

    await ProcessingJobModel.findByIdAndUpdate(jobId, {
      status: 'completed',
      currentStageIndex: 6,
      completedAt: new Date(),
    });

    await activityRepository.record({
      ownerId: doc.ownerId.toString(),
      projectId: doc.projectId.toString(),
      documentId: doc._id.toString(),
      type: 'document_indexed',
      title: `Indexed ${doc.filename}`,
      description: `Completed ${chunks.length} vector chunk(s) using ${embedResult.provider}:${embedResult.model}.`,
      actorName: 'Indexing Worker',
      status: 'success',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Document processing failed.';
    logger.error('Document processing job failed', {
      jobId,
      documentId: doc._id.toString(),
      stage: activeStage,
      error: message,
    });

    await advanceDocumentStage(doc._id.toString(), jobId, activeStage, 'failed', message);
    await ProcessingJobModel.findByIdAndUpdate(jobId, {
      status: 'failed',
      errorMessage: message,
      completedAt: new Date(),
    });

    await activityRepository.record({
      ownerId: doc.ownerId.toString(),
      projectId: doc.projectId.toString(),
      documentId: doc._id.toString(),
      type: 'document_failed',
      title: `Processing failed for ${doc.filename}`,
      description: message,
      actorName: 'Indexing Worker',
      status: 'error',
    }).catch(() => undefined);
  }
}
