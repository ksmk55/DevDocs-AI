import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface AppSettingsDoc extends Document {
  ownerId: Types.ObjectId;
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  defaultProjectId: string;
  completedChecklistIds: string[];
  notificationsReadAt?: Date;
  notifications: {
    processingComplete: boolean;
    processingFailed: boolean;
    weeklyDigest: boolean;
    querySuggestions: boolean;
  };
  assistant: {
    showRelevanceScores: boolean;
    autoOpenFirstCitation: boolean;
    codeBlockWrap: boolean;
  };
  privacy: {
    retainLocalHistory: boolean;
    maskSensitivePatterns: boolean;
  };
  updatedAt: Date;
}

const appSettingsSchema = new Schema<AppSettingsDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    sidebarCollapsed: { type: Boolean, default: false },
    defaultProjectId: { type: String, default: '' },
    completedChecklistIds: { type: [String], default: [] },
    notificationsReadAt: { type: Date },
    notifications: {
      processingComplete: { type: Boolean, default: true },
      processingFailed: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
      querySuggestions: { type: Boolean, default: true },
    },
    assistant: {
      showRelevanceScores: { type: Boolean, default: true },
      autoOpenFirstCitation: { type: Boolean, default: false },
      codeBlockWrap: { type: Boolean, default: false },
    },
    privacy: {
      retainLocalHistory: { type: Boolean, default: true },
      maskSensitivePatterns: { type: Boolean, default: true },
    },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const AppSettingsModel = mongoose.model<AppSettingsDoc>('AppSettings', appSettingsSchema);
