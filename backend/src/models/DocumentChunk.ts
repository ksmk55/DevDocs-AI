import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface DocumentChunkDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  documentId: Types.ObjectId;
  chunkIndex: number;
  sectionHeading: string;
  pageNumber?: number;
  content: string;
  tokenCount: number;
  charCount: number;
  embedding: number[];
  embeddingModel: string;
  embeddingDimension: number;
  createdAt: Date;
}

const documentChunkSchema = new Schema<DocumentChunkDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    chunkIndex: { type: Number, required: true },
    sectionHeading: { type: String, required: true },
    pageNumber: { type: Number },
    content: { type: String, required: true },
    tokenCount: { type: Number, required: true },
    charCount: { type: Number, required: true },
    embedding: { type: [Number], required: true },
    embeddingModel: { type: String, required: true },
    embeddingDimension: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

documentChunkSchema.index({ projectId: 1, ownerId: 1, documentId: 1, chunkIndex: 1 });
documentChunkSchema.index({ sectionHeading: 'text', content: 'text' });

export const DocumentChunkModel = mongoose.model<DocumentChunkDoc>(
  'DocumentChunk',
  documentChunkSchema
);
