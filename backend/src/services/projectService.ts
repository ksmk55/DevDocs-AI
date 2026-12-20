import { ConversationModel } from '../models/Conversation.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { GitHubRepositoryModel } from '../models/GitHubRepository.js';
import { MessageModel } from '../models/Message.js';
import { ProcessingJobModel } from '../models/ProcessingJob.js';
import { ProjectModel } from '../models/Project.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { projectRepository, type ProjectSummaryDto } from '../repositories/projectRepository.js';
import { storageAdapter } from '../storage/storageAdapter.js';
import { NotFoundError } from '../utils/errors.js';

export const projectService = {
  async list(
    ownerId: string,
    filters?: { search?: string; status?: string; sortBy?: string }
  ): Promise<ProjectSummaryDto[]> {
    return projectRepository.listByOwner(ownerId, filters);
  },

  async getById(projectId: string, ownerId: string): Promise<ProjectSummaryDto> {
    const project = await projectRepository.getSummaryById(projectId, ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }
    return project;
  },

  async create(
    ownerId: string,
    actorName: string,
    input: {
      name: string;
      description: string;
      color: string;
      icon: string;
      defaultChunkSize: number;
      defaultOverlap: number;
    }
  ): Promise<ProjectSummaryDto> {
    const created = await ProjectModel.create({
      ownerId,
      name: input.name,
      description: input.description,
      color: input.color,
      icon: input.icon,
      defaultChunkSize: input.defaultChunkSize,
      defaultOverlap: input.defaultOverlap,
      recentActivityAt: new Date(),
    });

    await activityRepository.record({
      ownerId,
      projectId: created._id.toString(),
      type: 'project_created',
      title: `Created project "${created.name}"`,
      description: created.description,
      actorName,
      status: 'success',
    });

    const summary = await projectRepository.getSummaryById(created._id.toString(), ownerId);
    return summary!;
  },

  async update(
    projectId: string,
    ownerId: string,
    actorName: string,
    updates: Partial<{
      name: string;
      description: string;
      color: string;
      icon: string;
      isPinned: boolean;
      defaultChunkSize: number;
      defaultOverlap: number;
    }>
  ): Promise<ProjectSummaryDto> {
    const project = await projectRepository.findOwnedById(projectId, ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    Object.assign(project, updates, { recentActivityAt: new Date() });
    await project.save();

    await activityRepository.record({
      ownerId,
      projectId,
      type: 'project_updated',
      title: `Updated project "${project.name}"`,
      description: 'Updated project configuration and chunking parameters.',
      actorName,
      status: 'info',
    });

    const summary = await projectRepository.getSummaryById(projectId, ownerId);
    return summary!;
  },

  async remove(projectId: string, ownerId: string, actorName: string): Promise<void> {
    const project = await projectRepository.findOwnedById(projectId, ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    const docs = await DocumentModel.find({ projectId: project._id, ownerId }).lean();
    await Promise.all(docs.map((d) => storageAdapter.deleteObject(d.storageKey)));

    await Promise.all([
      DocumentChunkModel.deleteMany({ projectId: project._id, ownerId }),
      DocumentModel.deleteMany({ projectId: project._id, ownerId }),
      ProcessingJobModel.deleteMany({ projectId: project._id, ownerId }),
      MessageModel.deleteMany({ projectId: project._id, ownerId }),
      ConversationModel.deleteMany({ projectId: project._id, ownerId }),
      GitHubRepositoryModel.deleteMany({ projectId: project._id, ownerId }),
      ProjectModel.deleteOne({ _id: project._id, ownerId }),
    ]);

    await activityRepository.record({
      ownerId,
      type: 'project_updated',
      title: `Deleted project "${project.name}"`,
      description: 'Removed project and associated documents, vectors, and conversations.',
      actorName,
      status: 'warning',
    });
  },
};
