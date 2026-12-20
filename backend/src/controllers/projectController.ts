import type { Response } from 'express';
import { projectService } from '../services/projectService.js';
import type { AuthenticatedRequest } from '../types/index.js';

export const projectController = {
  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const projects = await projectService.list(req.user!.id, {
      search: req.query.search as string | undefined,
      status: req.query.status as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
    });
    res.json({ data: projects });
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const project = await projectService.getById(req.params.id, req.user!.id);
    res.json({ data: project });
  },

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const project = await projectService.create(req.user!.id, req.user!.name, req.body);
    res.status(201).json({ data: project });
  },

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const project = await projectService.update(
      req.params.id,
      req.user!.id,
      req.user!.name,
      req.body
    );
    res.json({ data: project });
  },

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    await projectService.remove(req.params.id, req.user!.id, req.user!.name);
    res.status(204).send();
  },
};
