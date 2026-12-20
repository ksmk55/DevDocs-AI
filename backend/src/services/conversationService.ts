import mongoose from 'mongoose';
import { ConversationModel, type ConversationDoc } from '../models/Conversation.js';
import { MessageModel, type MessageDoc } from '../models/Message.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import { NotFoundError } from '../utils/errors.js';

export function toConversationDto(conv: ConversationDoc) {
  return {
    id: conv._id.toString(),
    projectId: conv.projectId.toString(),
    title: conv.title,
    createdAt: conv.createdAt.toISOString(),
    updatedAt: conv.updatedAt.toISOString(),
    messageCount: conv.messageCount,
    lastMessagePreview: conv.lastMessagePreview,
    isPinned: conv.isPinned,
  };
}

export function toMessageDto(msg: MessageDoc) {
  return {
    id: msg._id.toString(),
    conversationId: msg.conversationId.toString(),
    role: msg.role,
    content: msg.content,
    createdAt: msg.createdAt.toISOString(),
    citations: msg.citations ?? [],
    followUpSuggestions: msg.followUpSuggestions ?? [],
    status: msg.status,
    errorMessage: msg.errorMessage,
    modelLabel: msg.modelLabel,
  };
}

export const conversationService = {
  async list(
    ownerId: string,
    filters?: { projectId?: string; search?: string; sortBy?: string }
  ) {
    const query: Record<string, unknown> = { ownerId: new mongoose.Types.ObjectId(ownerId) };
    if (filters?.projectId && filters.projectId !== 'all') {
      if (!mongoose.isValidObjectId(filters.projectId)) return [];
      query.projectId = new mongoose.Types.ObjectId(filters.projectId);
    }

    if (filters?.search?.trim()) {
      const regex = new RegExp(filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { lastMessagePreview: regex }];
    }

    const sortMap: Record<string, Record<string, 1 | -1>> = {
      updatedAt: { updatedAt: -1 },
      createdAt: { createdAt: -1 },
      messageCount: { messageCount: -1, updatedAt: -1 },
    };
    const sort = sortMap[filters?.sortBy ?? 'updatedAt'] ?? { updatedAt: -1 };

    const conversations = await ConversationModel.find(query).sort(sort);
    return conversations.map(toConversationDto);
  },

  async create(ownerId: string, actorName: string, projectId: string, title?: string) {
    const project = await projectRepository.findOwnedById(projectId, ownerId);
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    const conv = await ConversationModel.create({
      ownerId,
      projectId: project._id,
      title: title?.trim() || 'New Assistant Conversation',
    });

    await activityRepository.record({
      ownerId,
      projectId: project._id.toString(),
      conversationId: conv._id.toString(),
      type: 'conversation_created',
      title: `Started conversation "${conv.title}"`,
      description: `Scoped to ${project.name}.`,
      actorName,
      status: 'info',
    });

    return toConversationDto(conv);
  },

  async getById(conversationId: string, ownerId: string) {
    const conv = await conversationRepository.findOwnedById(conversationId, ownerId);
    if (!conv) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    const messages = await MessageModel.find({
      conversationId: conv._id,
      ownerId: conv.ownerId,
    }).sort({ createdAt: 1 });

    return {
      conversation: toConversationDto(conv),
      messages: messages.map(toMessageDto),
    };
  },

  async rename(conversationId: string, ownerId: string, title: string) {
    const conv = await conversationRepository.findOwnedById(conversationId, ownerId);
    if (!conv) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }
    conv.title = title.trim();
    await conv.save();
    return toConversationDto(conv);
  },

  async clearMessages(conversationId: string, ownerId: string): Promise<void> {
    const conv = await conversationRepository.findOwnedById(conversationId, ownerId);
    if (!conv) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }
    await MessageModel.deleteMany({ conversationId: conv._id, ownerId });
    await conversationRepository.syncConversationStats(conv._id.toString());
  },

  async remove(conversationId: string, ownerId: string): Promise<void> {
    const ok = await conversationRepository.deleteWithMessages(conversationId, ownerId);
    if (!ok) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }
  },
};
