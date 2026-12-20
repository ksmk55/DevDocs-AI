import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { createInitialStages } from '../jobs/documentPipeline.js';
import { enqueueDocumentProcessingJob } from '../jobs/jobQueue.js';
import { sanitizeFilename } from '../middleware/upload.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel, type DocumentFileDoc } from '../models/Document.js';
import { ProcessingJobModel } from '../models/ProcessingJob.js';
import { ProjectModel } from '../models/Project.js';
import { UserModel } from '../models/User.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { storageAdapter } from '../storage/storageAdapter.js';
import type { DocumentFileType } from '../types/index.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export function inferFileType(filename: string): DocumentFileType {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'pdf';
  if (ext === '.md' || ext === '.markdown') return 'md';
  return 'txt';
}

export function toDocumentDto(doc: DocumentFileDoc) {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    filename: doc.filename,
    fileType: doc.fileType,
    sizeBytes: doc.sizeBytes,
    uploadedAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    status: doc.status,
    chunkCount: doc.chunkCount,
    pageCount: doc.pageCount,
    errorMessage: doc.errorMessage,
    currentStageIndex: doc.currentStageIndex,
    stages: doc.stages,
    extractedPreview: doc.extractedPreview,
    rawContent: doc.rawContent,
    isDemo: false,
  };
}

export const documentService = {
  async list(
    ownerId: string,
    filters?: {
      projectId?: string;
      search?: string;
      fileType?: string;
      status?: string;
      sortBy?: string;
      sortOrder?: string;
    }
  ) {
    const query: Record<string, unknown> = { ownerId: new mongoose.Types.ObjectId(ownerId) };

    if (filters?.projectId && filters.projectId !== 'all') {
      if (!mongoose.isValidObjectId(filters.projectId)) return [];
      query.projectId = new mongoose.Types.ObjectId(filters.projectId);
    }

    if (filters?.fileType && filters.fileType !== 'all') {
      query.fileType = filters.fileType;
    }

    if (filters?.status && filters.status !== 'all') {
      query.status = filters.status;
    }

    if (filters?.search?.trim()) {
      const regex = new RegExp(filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ filename: regex }, { extractedPreview: regex }];
    }

    const sortFieldMap: Record<string, string> = {
      uploadedAt: 'createdAt',
      filename: 'filename',
      sizeBytes: 'sizeBytes',
      chunkCount: 'chunkCount',
    };
    const sortKey = sortFieldMap[filters?.sortBy ?? 'uploadedAt'] ?? 'createdAt';
    const sortDir = filters?.sortOrder === 'asc' ? 1 : -1;

    const docs = await DocumentModel.find(query).sort({ [sortKey]: sortDir });
    return docs.map(toDocumentDto);
  },

  async getById(documentId: string, ownerId: string) {
    const doc = await documentRepository.findOwnedById(documentId, ownerId);
    if (!doc) {
      throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
    }

    const chunks = await DocumentChunkModel.find({
      documentId: doc._id,
      ownerId: doc.ownerId,
    })
      .sort({ chunkIndex: 1 })
      .lean();

    return {
      document: toDocumentDto(doc),
      chunks: chunks.map((c) => ({
        id: c._id.toString(),
        documentId: c.documentId.toString(),
        projectId: c.projectId.toString(),
        chunkIndex: c.chunkIndex,
        sectionHeading: c.sectionHeading,
        pageNumber: c.pageNumber,
        content: c.content,
        tokenCount: c.tokenCount,
        charCount: c.charCount,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  },

  async createFromUpload(params: {
    ownerId: string;
    actorName: string;
    projectId: string;
    file: Express.Multer.File;
  }) {
    const project = await projectRepository.findOwnedById(params.projectId, params.ownerId);
    if (!project) {
      await fs.unlink(params.file.path).catch(() => undefined);
      throw new NotFoundError('Target project not found.', 'PROJECT_NOT_FOUND');
    }

    const user = await UserModel.findById(params.ownerId);
    const currentUsed = user?.storageUsedBytes ?? 0;
    if (currentUsed + params.file.size > env.USER_STORAGE_QUOTA_BYTES) {
      await fs.unlink(params.file.path).catch(() => undefined);
      throw new BadRequestError(
        'Per-user storage quota exceeded. Delete unused documents before uploading.',
        'STORAGE_QUOTA_EXCEEDED'
      );
    }

    const safeName = sanitizeFilename(params.file.originalname);
    const fileType = inferFileType(safeName);
    const fileBuffer = await fs.readFile(params.file.path);
    const contentHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    const storageKey = `${params.ownerId}/${params.projectId}/${Date.now()}-${safeName}`;
    await storageAdapter.saveFromTempPath(params.file.path, storageKey);

    const doc = await DocumentModel.create({
      ownerId: params.ownerId,
      projectId: project._id,
      filename: safeName,
      fileType,
      mimeType: params.file.mimetype,
      sizeBytes: params.file.size,
      storageKey,
      status: 'Uploaded',
      chunkCount: 0,
      currentStageIndex: 0,
      stages: createInitialStages(),
      extractedPreview: 'Queued for background text extraction and vector indexing...',
      rawContent: '',
      contentHash,
    });

    await Promise.all([
      UserModel.findByIdAndUpdate(params.ownerId, { $inc: { storageUsedBytes: params.file.size } }),
      ProjectModel.findByIdAndUpdate(project._id, { recentActivityAt: new Date() }),
      activityRepository.record({
        ownerId: params.ownerId,
        projectId: project._id.toString(),
        documentId: doc._id.toString(),
        type: 'document_uploaded',
        title: `Uploaded ${safeName}`,
        description: 'File validated and queued for async extraction and vector indexing.',
        actorName: params.actorName,
        status: 'info',
      }),
    ]);

    const jobId = await enqueueDocumentProcessingJob({
      ownerId: params.ownerId,
      projectId: project._id.toString(),
      documentId: doc._id.toString(),
    });

    return {
      document: toDocumentDto(doc),
      jobId,
    };
  },

  async reprocess(documentId: string, ownerId: string, actorName: string) {
    const doc = await documentRepository.findOwnedById(documentId, ownerId);
    if (!doc) {
      throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
    }

    doc.status = 'Uploaded';
    doc.errorMessage = undefined;
    doc.currentStageIndex = 0;
    doc.stages = createInitialStages();
    await doc.save();

    await activityRepository.record({
      ownerId,
      projectId: doc.projectId.toString(),
      documentId: doc._id.toString(),
      type: 'document_reprocessed',
      title: `Queued reprocessing for ${doc.filename}`,
      description: 'Reset processing pipeline stages for re-indexing.',
      actorName,
      status: 'info',
    });

    const jobId = await enqueueDocumentProcessingJob({
      ownerId,
      projectId: doc.projectId.toString(),
      documentId: doc._id.toString(),
    });

    return {
      document: toDocumentDto(doc),
      jobId,
    };
  },

  async getStatus(documentId: string, ownerId: string) {
    const doc = await documentRepository.findOwnedById(documentId, ownerId);
    if (!doc) {
      throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
    }

    const latestJob = await ProcessingJobModel.findOne({
      documentId: doc._id,
      ownerId: doc.ownerId,
    })
      .sort({ createdAt: -1 })
      .lean();

    return {
      documentId: doc._id.toString(),
      status: doc.status,
      currentStageIndex: doc.currentStageIndex,
      stages: doc.stages,
      chunkCount: doc.chunkCount,
      errorMessage: doc.errorMessage,
      job: latestJob
        ? {
            id: latestJob._id.toString(),
            status: latestJob.status,
            attempts: latestJob.attempts,
            updatedAt: latestJob.updatedAt.toISOString(),
          }
        : null,
    };
  },

  async getDownloadPayload(documentId: string, ownerId: string) {
    const doc = await documentRepository.findOwnedById(documentId, ownerId);
    if (!doc) {
      throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
    }

    let buffer: Buffer;
    try {
      buffer = await storageAdapter.readBuffer(doc.storageKey);
    } catch {
      buffer = Buffer.from(doc.rawContent || doc.extractedPreview || '', 'utf8');
    }

    return {
      filename: doc.filename,
      mimeType: doc.mimeType || 'application/octet-stream',
      buffer,
    };
  },

  async remove(documentId: string, ownerId: string, actorName: string): Promise<void> {
    const deleted = await documentRepository.deleteDocumentAndArtifacts(documentId, ownerId);
    if (!deleted) {
      throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
    }

    const user = await UserModel.findById(ownerId).select('storageUsedBytes');
    const nextUsed = Math.max(0, (user?.storageUsedBytes ?? 0) - deleted.sizeBytes);

    await Promise.all([
      storageAdapter.deleteObject(deleted.storageKey),
      UserModel.findByIdAndUpdate(ownerId, { $set: { storageUsedBytes: nextUsed } }),
      activityRepository.record({
        ownerId,
        projectId: deleted.projectId.toString(),
        type: 'document_deleted',
        title: `Deleted ${deleted.filename}`,
        description: 'Removed document file, extracted chunks, and vector embeddings.',
        actorName,
        status: 'warning',
      }),
    ]);
  },
};
