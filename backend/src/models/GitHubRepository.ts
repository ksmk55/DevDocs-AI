import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface GitHubRepositoryDoc extends Document {
  ownerId: Types.ObjectId;
  projectId: Types.ObjectId;
  repoUrl: string;
  owner: string;
  name: string;
  branch: string;
  visibility: 'public' | 'private';
  status: 'connected' | 'syncing' | 'synced' | 'error';
  estimatedDocsCount: number;
  lastCheckedAt: Date;
  lastSyncedAt?: Date;
  lastError?: string;
  ignoredPatterns: string[];
  createdAt: Date;
  updatedAt: Date;
}

const githubRepoSchema = new Schema<GitHubRepositoryDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    repoUrl: { type: String, required: true, trim: true },
    owner: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    branch: { type: String, default: 'main', trim: true },
    visibility: { type: String, enum: ['public', 'private'], default: 'public' },
    status: {
      type: String,
      enum: ['connected', 'syncing', 'synced', 'error'],
      default: 'connected',
    },
    estimatedDocsCount: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: () => new Date() },
    lastSyncedAt: { type: Date },
    lastError: { type: String },
    ignoredPatterns: {
      type: [String],
      default: ['node_modules/**', 'dist/**', 'build/**', '.git/**', '.env*', '*.pem', '*.key'],
    },
  },
  { timestamps: true }
);

githubRepoSchema.index({ ownerId: 1, projectId: 1, repoUrl: 1 }, { unique: true });

export const GitHubRepositoryModel = mongoose.model<GitHubRepositoryDoc>(
  'GitHubRepository',
  githubRepoSchema
);
