import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { DocumentFileType, DocumentStatus, ProcessingStageItem } from '../types/index.js';

export interface DocumentFileDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  filename: string;
  fileType: DocumentFileType;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  status: DocumentStatus;
  chunkCount: number;
  pageCount?: number;
  errorMessage?: string;
  currentStageIndex: number;
  stages: ProcessingStageItem[];
  extractedPreview: string;
  rawContent: string;
  contentHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const stageSchema = new Schema<ProcessingStageItem>(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    description: { type: String, required: true },
    state: { type: String, enum: ['pending', 'in_progress', 'completed', 'failed'], required: true },
    timestamp: { type: String },
    detail: { type: String },
  },
  { _id: false }
);

const documentSchema = new Schema<DocumentFileDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    filename: { type: String, required: true, trim: true },
    fileType: { type: String, enum: ['pdf', 'md', 'txt'], required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true },
    status: {
      type: String,
      enum: ['Uploaded', 'Processing', 'Indexed', 'Failed'],
      default: 'Uploaded',
      index: true,
    },
    chunkCount: { type: Number, default: 0 },
    pageCount: { type: Number },
    errorMessage: { type: String },
    currentStageIndex: { type: Number, default: 0 },
    stages: { type: [stageSchema], default: [] },
    extractedPreview: { type: String, default: '' },
    rawContent: { type: String, default: '' },
    contentHash: { type: String, required: true },
  },
  { timestamps: true }
);

documentSchema.index({ projectId: 1, ownerId: 1, createdAt: -1 });
documentSchema.index({ projectId: 1, contentHash: 1 });

export const DocumentModel = mongoose.model<DocumentFileDoc>('Document', documentSchema);
