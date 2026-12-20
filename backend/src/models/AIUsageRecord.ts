import mongoose, { Schema, type Types } from 'mongoose';

export interface AIUsageRecordDoc {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  projectId?: Types.ObjectId;
  conversationId?: Types.ObjectId;
  provider: 'gemini' | 'openai';
  model: string;
  operation: 'embedding' | 'chat';
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
  createdAt: Date;
}

const aiUsageSchema = new Schema<AIUsageRecordDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
    provider: { type: String, enum: ['gemini', 'openai'], required: true },
    model: { type: String, required: true },
    operation: { type: String, enum: ['embedding', 'chat'], required: true },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    status: { type: String, enum: ['success', 'error'], required: true },
    errorMessage: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

aiUsageSchema.index({ ownerId: 1, createdAt: -1 });

export const AIUsageRecordModel = mongoose.model<AIUsageRecordDoc>('AIUsageRecord', aiUsageSchema);
