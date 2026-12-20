import crypto from 'node:crypto';
import path from 'node:path';
import axios from 'axios';
import { env } from '../config/env.js';
import { createInitialStages } from '../jobs/documentPipeline.js';
import { enqueueDocumentProcessingJob } from '../jobs/jobQueue.js';
import { sanitizeFilename } from '../middleware/upload.js';
import { DocumentModel } from '../models/Document.js';
import { GitHubRepositoryModel, type GitHubRepositoryDoc } from '../models/GitHubRepository.js';
import { ProjectModel } from '../models/Project.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { storageAdapter } from '../storage/storageAdapter.js';
import { BadRequestError, ConflictError, NotFoundError, ProviderError } from '../utils/errors.js';

const GITHUB_URL_REGEX = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;

const IGNORED_PATH_SEGMENTS = [
  'node_modules/',
  'dist/',
  'build/',
  '.next/',
  '.git/',
  'coverage/',
  'vendor/',
  '.venv/',
];

const BLOCKED_FILENAMES = [
  /^\.env/i,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /id_rsa/i,
  /credentials/i,
  /secrets?\./i,
];

const ELIGIBLE_EXTENSIONS = new Set(['.md', '.markdown', '.txt']);

export function isEligibleGitHubFile(filePath: string, sizeBytes?: number): boolean {
  const lower = filePath.toLowerCase();
  if (IGNORED_PATH_SEGMENTS.some((seg) => lower.includes(seg) || lower.startsWith(seg))) {
    return false;
  }
  const base = path.posix.basename(lower);
  if (BLOCKED_FILENAMES.some((re) => re.test(base))) {
    return false;
  }
  const ext = path.posix.extname(lower);
  if (!ELIGIBLE_EXTENSIONS.has(ext)) {
    return false;
  }
  if (sizeBytes !== undefined && sizeBytes > env.GITHUB_MAX_FILE_BYTES) {
    return false;
  }
  return true;
}

export function toGitHubDto(repo: GitHubRepositoryDoc) {
  return {
    id: repo._id.toString(),
    projectId: repo.projectId.toString(),
    repoUrl: repo.repoUrl,
    owner: repo.owner,
    name: repo.name,
    branch: repo.branch,
    visibility: repo.visibility,
    estimatedDocsCount: repo.estimatedDocsCount,
    lastCheckedAt: repo.lastCheckedAt.toISOString(),
    lastSyncedAt: repo.lastSyncedAt?.toISOString(),
    status: repo.status,
    lastError: repo.lastError,
    ignoredPatterns: repo.ignoredPatterns,
  };
}

export const githubSyncService = {
  async listByOwner(ownerId: string, projectId?: string) {
    const query: Record<string, unknown> = { ownerId };
    if (projectId) query.projectId = projectId;
    const repos = await GitHubRepositoryModel.find(query).sort({ updatedAt: -1 });
    return repos.map(toGitHubDto);
  },

  async connectRepository(input: {
    ownerId: string;
    projectId: string;
    repoUrl: string;
    branch: string;
    visibility: 'public' | 'private';
  }) {
    const project = await projectRepository.findOwnedById(input.projectId, input.ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    const match = input.repoUrl.trim().match(GITHUB_URL_REGEX);
    if (!match) {
      throw new BadRequestError('Invalid GitHub repository URL.', 'INVALID_GITHUB_URL');
    }

    const [, repoOwner, repoName] = match;
    const normalizedUrl = `https://github.com/${repoOwner}/${repoName}`;

    if (input.visibility === 'private' && !env.GITHUB_TOKEN) {
      throw new BadRequestError(
        'Private repository access requires server-side GITHUB_TOKEN / OAuth configuration. Raw passwords are never accepted.',
        'GITHUB_AUTH_REQUIRED'
      );
    }

    const existing = await GitHubRepositoryModel.findOne({
      ownerId: input.ownerId,
      projectId: project._id,
      repoUrl: normalizedUrl,
    });
    if (existing) {
      throw new ConflictError('This GitHub repository is already connected to the project.');
    }

    const created = await GitHubRepositoryModel.create({
      ownerId: input.ownerId,
      projectId: project._id,
      repoUrl: normalizedUrl,
      owner: repoOwner,
      name: repoName,
      branch: input.branch.trim() || 'main',
      visibility: input.visibility,
      status: 'connected',
      lastCheckedAt: new Date(),
    });

    return toGitHubDto(created);
  },

  async syncProjectRepository(ownerId: string, actorName: string, projectId: string) {
    const project = await projectRepository.findOwnedById(projectId, ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    const repo = await GitHubRepositoryModel.findOne({ ownerId, projectId: project._id }).sort({
      updatedAt: -1,
    });
    if (!repo) {
      throw new NotFoundError('No GitHub repository connected to this project.', 'REPO_NOT_FOUND');
    }

    if (repo.visibility === 'private' && !env.GITHUB_TOKEN) {
      throw new BadRequestError(
        'Private GitHub repositories require server OAuth / GITHUB_TOKEN.',
        'GITHUB_AUTH_REQUIRED'
      );
    }

    repo.status = 'syncing';
    await repo.save();

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'DevDocs-AI-Ingestion',
    };
    if (env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
    }

    try {
      const treeUrl = `https://api.github.com/repos/${repo.owner}/${repo.name}/git/trees/${encodeURIComponent(repo.branch)}?recursive=1`;
      const treeRes = await axios.get<{
        tree?: Array<{ path: string; type: string; size?: number }>;
      }>(treeUrl, { headers, timeout: 15000 });

      const eligibleFiles = (treeRes.data.tree ?? [])
        .filter((item) => item.type === 'blob' && isEligibleGitHubFile(item.path, item.size))
        .slice(0, env.GITHUB_MAX_FILES);

      repo.estimatedDocsCount = eligibleFiles.length;
      repo.lastCheckedAt = new Date();

      let syncedCount = 0;
      for (const item of eligibleFiles) {
        const rawUrl = `https://raw.githubusercontent.com/${repo.owner}/${repo.name}/${encodeURIComponent(repo.branch)}/${item.path}`;
        const fileRes = await axios.get<ArrayBuffer>(rawUrl, {
          headers,
          responseType: 'arraybuffer',
          timeout: 15000,
        });

        const buffer = Buffer.from(fileRes.data);
        if (buffer.byteLength > env.GITHUB_MAX_FILE_BYTES) continue;

        const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');
        const safeName = sanitizeFilename(item.path.replace(/\//g, '__'));
        const fileType = item.path.toLowerCase().endsWith('.txt') ? 'txt' : 'md';
        const storageKey = `${ownerId}/${project._id.toString()}/gh-${Date.now()}-${safeName}`;

        await storageAdapter.saveBuffer(buffer, storageKey);

        const doc = await DocumentModel.create({
          ownerId,
          projectId: project._id,
          filename: item.path,
          fileType,
          mimeType: fileType === 'md' ? 'text/markdown' : 'text/plain',
          sizeBytes: buffer.byteLength,
          storageKey,
          status: 'Uploaded',
          chunkCount: 0,
          currentStageIndex: 0,
          stages: createInitialStages(),
          extractedPreview: `Synced from ${repo.owner}/${repo.name}@${repo.branch}`,
          rawContent: '',
          contentHash,
        });

        await enqueueDocumentProcessingJob({
          ownerId,
          projectId: project._id.toString(),
          documentId: doc._id.toString(),
        });
        syncedCount += 1;
      }

      repo.status = 'synced';
      repo.lastSyncedAt = new Date();
      repo.lastError = undefined;
      await repo.save();

      await ProjectModel.findByIdAndUpdate(project._id, { recentActivityAt: new Date() });
      await activityRepository.record({
        ownerId,
        projectId: project._id.toString(),
        type: 'github_sync',
        title: `Synced ${repo.owner}/${repo.name}`,
        description: `Queued ${syncedCount} eligible documentation file(s) from branch "${repo.branch}".`,
        actorName,
        status: 'success',
      });

      return { repository: toGitHubDto(repo), queuedFiles: syncedCount };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch repository tree from GitHub.';
      repo.status = 'error';
      repo.lastError = msg;
      await repo.save();
      throw new ProviderError(`GitHub sync failed: ${msg}`, 502, 'GITHUB_SYNC_FAILED');
    }
  },

  async remove(repoId: string, ownerId: string): Promise<void> {
    const deleted = await GitHubRepositoryModel.findOneAndDelete({ _id: repoId, ownerId });
    if (!deleted) {
      throw new NotFoundError('GitHub repository binding not found.', 'REPO_NOT_FOUND');
    }
  },
};
