import type { Response } from 'express';
import { documentService } from '../services/documentService.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { BadRequestError } from '../utils/errors.js';

export const documentController = {
  async listAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    const docs = await documentService.list(req.user!.id, {
      projectId: req.query.projectId as string | undefined,
      search: req.query.search as string | undefined,
      fileType: req.query.fileType as string | undefined,
      status: req.query.status as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as string | undefined,
    });
    res.json({ data: docs });
  },

  async listByProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    const docs = await documentService.list(req.user!.id, {
      projectId: req.params.id,
      search: req.query.search as string | undefined,
      fileType: req.query.fileType as string | undefined,
      status: req.query.status as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as string | undefined,
    });
    res.json({ data: docs });
  },

  async uploadToProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.file) {
      throw new BadRequestError('No file provided under field "file".', 'MISSING_FILE');
    }
    const result = await documentService.createFromUpload({
      ownerId: req.user!.id,
      actorName: req.user!.name,
      projectId: req.params.id,
      file: req.file,
    });
    res.status(202).json({ data: result });
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await documentService.getById(req.params.id, req.user!.id);
    res.json({ data: result });
  },

  async getStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const status = await documentService.getStatus(req.params.id, req.user!.id);
    res.json({ data: status });
  },

  async reprocess(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await documentService.reprocess(
      req.params.id,
      req.user!.id,
      req.user!.name
    );
    res.status(202).json({ data: result });
  },

  async download(req: AuthenticatedRequest, res: Response): Promise<void> {
    const payload = await documentService.getDownloadPayload(req.params.id, req.user!.id);
    res.setHeader('Content-Type', payload.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${payload.filename.replace(/"/g, '')}"`
    );
    res.send(payload.buffer);
  },

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    await documentService.remove(req.params.id, req.user!.id, req.user!.name);
    res.status(204).send();
  },
};
