import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ProjectDoc extends Document {
  ownerId: Types.ObjectId;
  name: string;
  description: string;
  color: string;
  icon: string;
  defaultChunkSize: number;
  defaultOverlap: number;
  isPinned: boolean;
  recentActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<ProjectDoc>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    color: { type: String, default: '#4F46E5' },
    icon: { type: String, default: 'layers' },
    defaultChunkSize: { type: Number, default: 512, min: 128, max: 2048 },
    defaultOverlap: { type: Number, default: 64, min: 0, max: 512 },
    isPinned: { type: Boolean, default: false },
    recentActivityAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

projectSchema.index({ ownerId: 1, recentActivityAt: -1 });

export const ProjectModel = mongoose.model<ProjectDoc>('Project', projectSchema);
