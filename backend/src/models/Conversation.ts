import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ConversationDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<ConversationDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    messageCount: { type: Number, default: 0 },
    lastMessagePreview: { type: String, default: 'No messages yet — ask a question to begin.' },
    isPinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

conversationSchema.index({ ownerId: 1, projectId: 1, updatedAt: -1 });

export const ConversationModel = mongoose.model<ConversationDoc>('Conversation', conversationSchema);
