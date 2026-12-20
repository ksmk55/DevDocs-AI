import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface ProcessingJobDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  documentId: Types.ObjectId;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  currentStageIndex: number;
  errorMessage?: string;
  lockedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const processingJobSchema = new Schema<ProcessingJobDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed'],
      default: 'queued',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    currentStageIndex: { type: Number, default: 0 },
    errorMessage: { type: String },
    lockedAt: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

processingJobSchema.index({ status: 1, createdAt: 1 });

export const ProcessingJobModel = mongoose.model<ProcessingJobDoc>(
  'ProcessingJob',
  processingJobSchema
);
