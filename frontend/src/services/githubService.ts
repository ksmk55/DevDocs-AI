import { mockRepository } from '../mock/repository';
import type { GitHubRepositoryDemo } from '../types';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';

const GITHUB_URL_REGEX = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;

export const githubService = {
  async list(): Promise<GitHubRepositoryDemo[]> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<GitHubRepositoryDemo[]>('/github');
    }
    await simulateMockLatency(110);
    return [...mockRepository.getState().githubRepos];
  },

  validateRepositoryUrl(url: string): { valid: boolean; owner?: string; name?: string; error?: string } {
    const match = url.trim().match(GITHUB_URL_REGEX);
    if (!match) {
      return {
        valid: false,
        error: 'Enter a valid GitHub repository URL (e.g., https://github.com/owner/repository).',
      };
    }
    return { valid: true, owner: match[1], name: match[2] };
  },

  async saveDemoConnection(input: {
    projectId: string;
    repoUrl: string;
    branch: string;
    visibility: 'public' | 'private';
  }): Promise<GitHubRepositoryDemo> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.post<GitHubRepositoryDemo>(
        `/projects/${encodeURIComponent(input.projectId)}/github`,
        {
          repoUrl: input.repoUrl,
          branch: input.branch,
          visibility: input.visibility,
        }
      );
    }

    await simulateMockLatency(200);
    const parsed = this.validateRepositoryUrl(input.repoUrl);
    if (!parsed.valid || !parsed.owner || !parsed.name) {
      throw new ApiClientError({
        message: parsed.error ?? 'Invalid GitHub URL.',
        code: 'INVALID_GITHUB_URL',
        status: 400,
      });
    }

    const now = new Date().toISOString();
    const record: GitHubRepositoryDemo = {
      id: `gh-repo-${Date.now()}`,
      projectId: input.projectId,
      repoUrl: `https://github.com/${parsed.owner}/${parsed.name}`,
      owner: parsed.owner,
      name: parsed.name,
      branch: input.branch.trim() || 'main',
      visibility: input.visibility,
      estimatedDocsCount: 18,
      lastCheckedAt: now,
      status: 'preview_validated',
      ignoredPatterns: ['node_modules/**', 'dist/**', 'build/**', '.git/**', '.env*', '*.pem', '*.key'],
    };

    mockRepository.update((draft) => {
      draft.githubRepos.unshift(record);
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId: input.projectId,
        type: 'github_preview',
        title: `Validated GitHub preview: ${record.owner}/${record.name}`,
        description: 'Repository URL saved as Phase 2 preview card (live sync disabled in Phase 1).',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: now,
        status: 'info',
      });
    });

    return record;
  },

  async syncRepository(projectId: string): Promise<{ queuedFiles: number }> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.post<{ queuedFiles: number }>(
        `/projects/${encodeURIComponent(projectId)}/github/sync`
      );
    }
    throw new ApiClientError({
      message: 'Live repository synchronization requires Phase 2 backend.',
      code: 'PHASE2_REQUIRED',
      status: 501,
    });
  },

  async removeDemoConnection(id: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.delete(`/github/${encodeURIComponent(id)}`);
      return;
    }

    await simulateMockLatency(100);
    mockRepository.update((draft) => {
      draft.githubRepos = draft.githubRepos.filter((r) => r.id !== id);
    });
  },
};
