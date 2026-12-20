import type { Response } from 'express';
import { ragService } from '../rag/ragService.js';
import { conversationService, toConversationDto, toMessageDto } from '../services/conversationService.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { NotFoundError } from '../utils/errors.js';

export const conversationController = {
  async listAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    const list = await conversationService.list(req.user!.id, {
      projectId: req.query.projectId as string | undefined,
      search: req.query.search as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
    });
    res.json({ data: list });
  },

  async listByProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    const list = await conversationService.list(req.user!.id, {
      projectId: req.params.id,
      search: req.query.search as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
    });
    res.json({ data: list });
  },

  async createInProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    const conv = await conversationService.create(
      req.user!.id,
      req.user!.name,
      req.params.id,
      req.body?.title
    );
    res.status(201).json({ data: conv });
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const data = await conversationService.getById(req.params.id, req.user!.id);
    res.json({ data });
  },

  async rename(req: AuthenticatedRequest, res: Response): Promise<void> {
    const updated = await conversationService.rename(req.params.id, req.user!.id, req.body.title);
    res.json({ data: updated });
  },

  async clearMessages(req: AuthenticatedRequest, res: Response): Promise<void> {
    await conversationService.clearMessages(req.params.id, req.user!.id);
    res.status(204).send();
  },

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    await conversationService.remove(req.params.id, req.user!.id);
    res.status(204).send();
  },

  async listMessages(req: AuthenticatedRequest, res: Response): Promise<void> {
    const data = await conversationService.getById(req.params.id, req.user!.id);
    res.json({ data: data.messages });
  },

  async postMessage(req: AuthenticatedRequest, res: Response): Promise<void> {
    const conv = await conversationRepository.findOwnedById(req.params.id, req.user!.id);
    if (!conv) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    const result = await ragService.askQuestion({
      ownerId: req.user!.id,
      actorName: req.user!.name,
      projectId: conv.projectId.toString(),
      conversationId: conv._id.toString(),
      question: req.body.question,
      documentIdFilter: req.body.documentIdFilter,
    });

    res.status(201).json({
      data: {
        conversationId: result.conversation._id.toString(),
        conversation: toConversationDto(result.conversation),
        userMessage: toMessageDto(result.userMessage),
        assistantMessage: toMessageDto(result.assistantMessage),
      },
    });
  },

  async askAssistant(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await ragService.askQuestion({
      ownerId: req.user!.id,
      actorName: req.user!.name,
      projectId: req.body.projectId,
      conversationId: req.body.conversationId,
      question: req.body.question,
      documentIdFilter: req.body.documentIdFilter,
    });

    res.status(201).json({
      data: {
        conversationId: result.conversation._id.toString(),
        conversation: toConversationDto(result.conversation),
        userMessage: toMessageDto(result.userMessage),
        assistantMessage: toMessageDto(result.assistantMessage),
      },
    });
  },

  async regenerate(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await ragService.regenerateLastResponse({
      ownerId: req.user!.id,
      actorName: req.user!.name,
      conversationId: req.params.id,
      documentIdFilter: req.body?.documentIdFilter,
    });

    res.status(201).json({
      data: {
        conversationId: result.conversation._id.toString(),
        conversation: toConversationDto(result.conversation),
        userMessage: toMessageDto(result.userMessage),
        assistantMessage: toMessageDto(result.assistantMessage),
      },
    });
  },
};
