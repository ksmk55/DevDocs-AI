import { mockRepository } from '../mock/repository';
import type { Project, ProjectIconName, ProjectProcessingStatus } from '../types';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';

export interface ProjectCreateInput {
  name: string;
  description: string;
  color: string;
  icon: ProjectIconName;
  defaultChunkSize?: number;
  defaultOverlap?: number;
}

export interface ProjectUpdateInput {
  name?: string;
  description?: string;
  color?: string;
  icon?: ProjectIconName;
  isPinned?: boolean;
  defaultChunkSize?: number;
  defaultOverlap?: number;
}

export interface ProjectQueryParams {
  search?: string;
  status?: ProjectProcessingStatus | 'all';
  sortBy?: 'updated' | 'name' | 'documents' | 'chunks';
}

export const projectService = {
  async list(params?: ProjectQueryParams): Promise<Project[]> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<Project[]>('/projects', { params });
    }

    await simulateMockLatency(140);
    let projects = [...mockRepository.getState().projects];

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      projects = projects.filter(
        (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      );
    }

    if (params?.status && params.status !== 'all') {
      projects = projects.filter((p) => p.processingStatus === params.status);
    }

    const sortBy = params?.sortBy ?? 'updated';
    projects.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'documents') return b.documentCount - a.documentCount;
      if (sortBy === 'chunks') return b.chunkCount - a.chunkCount;
      return new Date(b.recentActivityAt).getTime() - new Date(a.recentActivityAt).getTime();
    });

    return projects;
  },

  async getById(projectId: string): Promise<Project> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<Project>(`/projects/${encodeURIComponent(projectId)}`);
    }

    await simulateMockLatency(110);
    const project = mockRepository.getState().projects.find((p) => p.id === projectId);
    if (!project) {
      throw new ApiClientError({
        message: `Project "${projectId}" was not found in the demo workspace.`,
        code: 'PROJECT_NOT_FOUND',
        status: 404,
      });
    }
    return project;
  },

  async create(input: ProjectCreateInput): Promise<Project> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.post<Project>('/projects', input);
    }

    await simulateMockLatency(200);
    const now = new Date().toISOString();
    const project: Project = {
      id: `proj-${Date.now()}`,
      name: input.name.trim(),
      description: input.description.trim(),
      color: input.color,
      icon: input.icon,
      documentCount: 0,
      indexedDocumentCount: 0,
      chunkCount: 0,
      processingStatus: 'idle',
      recentActivityAt: now,
      createdAt: now,
      updatedAt: now,
      isPinned: false,
      defaultChunkSize: input.defaultChunkSize ?? 512,
      defaultOverlap: input.defaultOverlap ?? 64,
    };

    mockRepository.update((draft) => {
      draft.projects.unshift(project);
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId: project.id,
        type: 'project_created',
        title: `Created project "${project.name}"`,
        description: project.description || 'Initialized new demo documentation workspace.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: now,
        status: 'success',
      });
    });

    return project;
  },

  async update(projectId: string, input: ProjectUpdateInput): Promise<Project> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.patch<Project>(`/projects/${encodeURIComponent(projectId)}`, input);
    }

    await simulateMockLatency(160);
    const now = new Date().toISOString();
    let updated: Project | undefined;

    mockRepository.update((draft) => {
      const idx = draft.projects.findIndex((p) => p.id === projectId);
      if (idx === -1) return;
      updated = {
        ...draft.projects[idx],
        ...input,
        name: input.name !== undefined ? input.name.trim() : draft.projects[idx].name,
        description:
          input.description !== undefined ? input.description.trim() : draft.projects[idx].description,
        updatedAt: now,
        recentActivityAt: now,
      };
      draft.projects[idx] = updated;
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId,
        type: 'project_updated',
        title: `Updated project "${updated.name}"`,
        description: 'Saved project metadata and chunking configuration in demo workspace.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: now,
        status: 'info',
      });
    });

    if (!updated) {
      throw new ApiClientError({
        message: 'Project not found.',
        code: 'PROJECT_NOT_FOUND',
        status: 404,
      });
    }

    return updated;
  },

  async remove(projectId: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.delete(`/projects/${encodeURIComponent(projectId)}`);
      return;
    }

    await simulateMockLatency(180);
    const existing = mockRepository.getState().projects.find((p) => p.id === projectId);
    if (!existing) {
      throw new ApiClientError({
        message: 'Project not found.',
        code: 'PROJECT_NOT_FOUND',
        status: 404,
      });
    }

    mockRepository.update((draft) => {
      draft.projects = draft.projects.filter((p) => p.id !== projectId);
      draft.documents = draft.documents.filter((d) => d.projectId !== projectId);
      draft.chunks = draft.chunks.filter((c) => c.projectId !== projectId);
      const removedConvIds = new Set(
        draft.conversations.filter((c) => c.projectId === projectId).map((c) => c.id)
      );
      draft.conversations = draft.conversations.filter((c) => c.projectId !== projectId);
      draft.messages = draft.messages.filter((m) => !removedConvIds.has(m.conversationId));
      draft.githubRepos = draft.githubRepos.filter((g) => g.projectId !== projectId);
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        type: 'project_updated',
        title: `Deleted project "${existing.name}"`,
        description: 'Removed project and associated demo documents, chunks, and conversations.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: new Date().toISOString(),
        status: 'warning',
      });
    });
  },
};
