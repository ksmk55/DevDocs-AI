import mongoose, { Schema, type Document } from 'mongoose';

export interface RefreshTokenEntry {
  tokenHash: string;
  expiresAt: Date;
}

export interface UserDoc extends Document {
  email: string;
  passwordHash: string;
  name: string;
  title: string;
  company: string;
  avatarInitials: string;
  storageUsedBytes: number;
  refreshTokens: RefreshTokenEntry[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenEntry>(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false }
);

const userSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    title: { type: String, default: 'Software Developer', trim: true },
    company: { type: String, default: 'DevDocs AI Workspace', trim: true },
    avatarInitials: { type: String, required: true, trim: true },
    storageUsedBytes: { type: Number, default: 0 },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<UserDoc>('User', userSchema);
