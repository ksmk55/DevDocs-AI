import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ActivityEventDoc extends Document {
  ownerId: Types.ObjectId;
  projectId?: Types.ObjectId;
  documentId?: Types.ObjectId;
  conversationId?: Types.ObjectId;
  type:
    | 'project_created'
    | 'project_updated'
    | 'document_uploaded'
    | 'document_indexed'
    | 'document_failed'
    | 'document_reprocessed'
    | 'document_deleted'
    | 'ai_query'
    | 'conversation_created'
    | 'github_sync';
  title: string;
  description: string;
  actorName: string;
  status: 'success' | 'info' | 'warning' | 'error';
  createdAt: Date;
}

const activityEventSchema = new Schema<ActivityEventDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document' },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
    type: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    actorName: { type: String, required: true },
    status: { type: String, enum: ['success', 'info', 'warning', 'error'], default: 'info' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityEventSchema.index({ ownerId: 1, createdAt: -1 });

export const ActivityEventModel = mongoose.model<ActivityEventDoc>(
  'ActivityEvent',
  activityEventSchema
);
