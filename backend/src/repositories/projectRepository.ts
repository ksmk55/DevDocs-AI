import mongoose from 'mongoose';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { ProjectModel, type ProjectDoc } from '../models/Project.js';

export interface ProjectSummaryDto {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  documentCount: number;
  indexedDocumentCount: number;
  chunkCount: number;
  processingStatus: 'idle' | 'processing' | 'attention';
  recentActivityAt: string;
  createdAt: string;
  updatedAt: string;
  isPinned: boolean;
  defaultChunkSize: number;
  defaultOverlap: number;
}

export const projectRepository = {
  async listByOwner(ownerId: string, filters?: { search?: string; status?: string; sortBy?: string }): Promise<ProjectSummaryDto[]> {
    const query: Record<string, unknown> = { ownerId: new mongoose.Types.ObjectId(ownerId) };
    if (filters?.search?.trim()) {
      const regex = new RegExp(filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { description: regex }];
    }

    const projects = await ProjectModel.find(query).lean();
    if (projects.length === 0) return [];

    const projectIds = projects.map((p) => p._id);
    const [docStats, chunkStats] = await Promise.all([
      DocumentModel.aggregate<{
        _id: mongoose.Types.ObjectId;
        total: number;
        indexed: number;
        processing: number;
        failed: number;
      }>([
        { $match: { projectId: { $in: projectIds }, ownerId: new mongoose.Types.ObjectId(ownerId) } },
        {
          $group: {
            _id: '$projectId',
            total: { $sum: 1 },
            indexed: { $sum: { $cond: [{ $eq: ['$status', 'Indexed'] }, 1, 0] } },
            processing: {
              $sum: {
                $cond: [{ $in: ['$status', ['Uploaded', 'Processing']] }, 1, 0],
              },
            },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          },
        },
      ]),
      DocumentChunkModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { projectId: { $in: projectIds }, ownerId: new mongoose.Types.ObjectId(ownerId) } },
        { $group: { _id: '$projectId', count: { $sum: 1 } } },
      ]),
    ]);

    const docMap = new Map(docStats.map((s) => [s._id.toString(), s]));
    const chunkMap = new Map(chunkStats.map((s) => [s._id.toString(), s.count]));

    let summaries: ProjectSummaryDto[] = projects.map((p) => {
      const id = p._id.toString();
      const d = docMap.get(id);
      const chunkCount = chunkMap.get(id) ?? 0;
      const processingStatus: ProjectSummaryDto['processingStatus'] =
        d && d.failed > 0 ? 'attention' : d && d.processing > 0 ? 'processing' : 'idle';

      return {
        id,
        name: p.name,
        description: p.description,
        color: p.color,
        icon: p.icon,
        documentCount: d?.total ?? 0,
        indexedDocumentCount: d?.indexed ?? 0,
        chunkCount,
        processingStatus,
        recentActivityAt: p.recentActivityAt.toISOString(),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        isPinned: p.isPinned,
        defaultChunkSize: p.defaultChunkSize,
        defaultOverlap: p.defaultOverlap,
      };
    });

    if (filters?.status && filters.status !== 'all') {
      summaries = summaries.filter((s) => s.processingStatus === filters.status);
    }

    const sortBy = filters?.sortBy ?? 'updated';
    summaries.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'documents') return b.documentCount - a.documentCount;
      if (sortBy === 'chunks') return b.chunkCount - a.chunkCount;
      return new Date(b.recentActivityAt).getTime() - new Date(a.recentActivityAt).getTime();
    });

    return summaries;
  },

  async findOwnedById(projectId: string, ownerId: string): Promise<ProjectDoc | null> {
    if (!mongoose.isValidObjectId(projectId)) return null;
    return ProjectModel.findOne({ _id: projectId, ownerId });
  },

  async getSummaryById(projectId: string, ownerId: string): Promise<ProjectSummaryDto | null> {
    if (!mongoose.isValidObjectId(projectId)) return null;
    const all = await this.listByOwner(ownerId);
    return all.find((p) => p.id === projectId) ?? null;
  },
};
