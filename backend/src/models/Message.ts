import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { CitationDto } from '../types/index.js';

export interface MessageDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  conversationId: Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  citations: CitationDto[];
  followUpSuggestions: string[];
  status: 'complete' | 'error';
  errorMessage?: string;
  modelLabel?: string;
  createdAt: Date;
}

const citationSchema = new Schema<CitationDto>(
  {
    id: { type: String, required: true },
    documentId: { type: String, required: true },
    chunkId: { type: String, required: true },
    projectId: { type: String, required: true },
    filename: { type: String, required: true },
    sectionOrPage: { type: String, required: true },
    excerpt: { type: String, required: true },
    relevanceScore: { type: Number, required: true },
    matchType: { type: String, enum: ['keyword-demo', 'semantic-phase2'], required: true },
  },
  { _id: false }
);

const messageSchema = new Schema<MessageDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, default: '' },
    citations: { type: [citationSchema], default: [] },
    followUpSuggestions: { type: [String], default: [] },
    status: { type: String, enum: ['complete', 'error'], default: 'complete' },
    errorMessage: { type: String },
    modelLabel: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

export const MessageModel = mongoose.model<MessageDoc>('Message', messageSchema);
