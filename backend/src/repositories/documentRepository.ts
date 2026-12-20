import mongoose from 'mongoose';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel, type DocumentFileDoc } from '../models/Document.js';
import { ProcessingJobModel } from '../models/ProcessingJob.js';

export const documentRepository = {
  async findOwnedById(documentId: string, ownerId: string): Promise<DocumentFileDoc | null> {
    if (!mongoose.isValidObjectId(documentId)) return null;
    return DocumentModel.findOne({ _id: documentId, ownerId });
  },

  async deleteDocumentAndArtifacts(documentId: string, ownerId: string): Promise<DocumentFileDoc | null> {
    if (!mongoose.isValidObjectId(documentId)) return null;
    const doc = await DocumentModel.findOneAndDelete({ _id: documentId, ownerId });
    if (!doc) return null;

    await Promise.all([
      DocumentChunkModel.deleteMany({ documentId: doc._id, ownerId: doc.ownerId }),
      ProcessingJobModel.deleteMany({ documentId: doc._id, ownerId: doc.ownerId }),
    ]);

    return doc;
  },

  async deleteChunksForDocument(documentId: string, ownerId: string): Promise<void> {
    await DocumentChunkModel.deleteMany({ documentId, ownerId });
  },

  async checkProjectEmbeddingDimensionConflict(
    projectId: string,
    expectedDimension: number
  ): Promise<number | null> {
    const sample = await DocumentChunkModel.findOne({ projectId })
      .select('embeddingDimension')
      .lean();
    if (sample && sample.embeddingDimension !== expectedDimension) {
      return sample.embeddingDimension;
    }
    return null;
  },
};
