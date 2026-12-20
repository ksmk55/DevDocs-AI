import type { Response } from 'express';
import { githubSyncService } from '../github/githubSyncService.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { dashboardService } from '../services/dashboardService.js';
import { searchService } from '../services/searchService.js';
import { settingsService } from '../services/settingsService.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { NotFoundError } from '../utils/errors.js';

export const searchController = {
  async searchGlobal(req: AuthenticatedRequest, res: Response): Promise<void> {
    const results = await searchService.search({
      ownerId: req.user!.id,
      query: req.body.query,
      projectId: req.body.projectId,
      fileType: req.body.fileType,
      mode: req.body.mode,
    });
    res.json({ data: results });
  },

  async searchProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    const project = await projectRepository.findOwnedById(req.params.id, req.user!.id);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }
    const results = await searchService.search({
      ownerId: req.user!.id,
      query: req.body.query,
      projectId: project._id.toString(),
      fileType: req.body.fileType,
      mode: req.body.mode,
    });
    res.json({ data: results });
  },
};

export const githubController = {
  async listAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    const repos = await githubSyncService.listByOwner(req.user!.id);
    res.json({ data: repos });
  },

  async listByProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    const project = await projectRepository.findOwnedById(req.params.id, req.user!.id);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }
    const repos = await githubSyncService.listByOwner(req.user!.id, req.params.id);
    res.json({ data: repos });
  },

  async connect(req: AuthenticatedRequest, res: Response): Promise<void> {
    const created = await githubSyncService.connectRepository({
      ownerId: req.user!.id,
      projectId: req.params.id,
      repoUrl: req.body.repoUrl,
      branch: req.body.branch,
      visibility: req.body.visibility,
    });
    res.status(201).json({ data: created });
  },

  async sync(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await githubSyncService.syncProjectRepository(
      req.user!.id,
      req.user!.name,
      req.params.id
    );
    res.status(202).json({ data: result });
  },

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    await githubSyncService.remove(req.params.repoId, req.user!.id);
    res.status(204).send();
  },
};

export const dashboardController = {
  async metrics(req: AuthenticatedRequest, res: Response): Promise<void> {
    const data = await dashboardService.getMetricsAndCharts(req.user!.id);
    res.json({ data });
  },

  async activity(req: AuthenticatedRequest, res: Response): Promise<void> {
    const events = await dashboardService.listActivity(
      req.user!.id,
      req.query.projectId as string | undefined
    );
    res.json({ data: events });
  },

  async toggleChecklist(req: AuthenticatedRequest, res: Response): Promise<void> {
    const ids = await dashboardService.toggleChecklistItem(req.user!.id, req.params.itemId);
    res.json({ data: { completedChecklistIds: ids } });
  },

  async notifications(req: AuthenticatedRequest, res: Response): Promise<void> {
    const items = await dashboardService.listNotifications(req.user!.id);
    res.json({ data: items });
  },

  async markNotificationsRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    await dashboardService.markAllNotificationsRead(req.user!.id);
    res.json({ data: { read: true } });
  },
};

export const settingsController = {
  async get(req: AuthenticatedRequest, res: Response): Promise<void> {
    const settings = await settingsService.getByOwner(req.user!.id);
    res.json({ data: settings });
  },

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const updated = await settingsService.updateByOwner(req.user!.id, req.body);
    res.json({ data: updated });
  },
};
