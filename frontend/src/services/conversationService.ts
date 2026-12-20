import { mockRepository } from '../mock/repository';
import type { ChatMessage, Conversation } from '../types';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';

export interface ConversationQueryParams {
  projectId?: string;
  search?: string;
  sortBy?: 'updatedAt' | 'createdAt' | 'messageCount';
}

export const conversationService = {
  async list(params?: ConversationQueryParams): Promise<Conversation[]> {
    if (!API_CONFIG.useMockServices) {
      if (params?.projectId && params.projectId !== 'all') {
        return apiClient.get<Conversation[]>(
          `/projects/${encodeURIComponent(params.projectId)}/conversations`,
          { params }
        );
      }
      return apiClient.get<Conversation[]>('/conversations', { params });
    }

    await simulateMockLatency(120);
    let list = [...mockRepository.getState().conversations];

    if (params?.projectId && params.projectId !== 'all') {
      list = list.filter((c) => c.projectId === params.projectId);
    }

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.lastMessagePreview.toLowerCase().includes(q)
      );
    }

    const sortBy = params?.sortBy ?? 'updatedAt';
    list.sort((a, b) => {
      if (sortBy === 'messageCount') return b.messageCount - a.messageCount;
      if (sortBy === 'createdAt') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return list;
  },

  async getById(conversationId: string): Promise<{ conversation: Conversation; messages: ChatMessage[] }> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<{ conversation: Conversation; messages: ChatMessage[] }>(
        `/conversations/${encodeURIComponent(conversationId)}`
      );
    }

    await simulateMockLatency(100);
    const state = mockRepository.getState();
    const conversation = state.conversations.find((c) => c.id === conversationId);
    if (!conversation) {
      throw new ApiClientError({
        message: `Conversation "${conversationId}" was not found.`,
        code: 'CONVERSATION_NOT_FOUND',
        status: 404,
      });
    }
    const messages = state.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return { conversation, messages };
  },

  async create(projectId: string, title = 'New Assistant Conversation'): Promise<Conversation> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.post<Conversation>(
        `/projects/${encodeURIComponent(projectId)}/conversations`,
        { title }
      );
    }

    await simulateMockLatency(120);
    const now = new Date().toISOString();
    const conversation: Conversation = {
      id: `conv-${Date.now()}`,
      projectId,
      title: title.trim() || 'New Assistant Conversation',
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      lastMessagePreview: 'No messages yet — ask a question to begin.',
    };

    mockRepository.update((draft) => {
      draft.conversations.unshift(conversation);
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId,
        conversationId: conversation.id,
        type: 'conversation_created',
        title: `Started conversation "${conversation.title}"`,
        description: 'Initialized demo Q&A thread scoped to project documents.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: now,
        status: 'info',
      });
    });

    return conversation;
  },

  async rename(conversationId: string, title: string): Promise<Conversation> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.patch<Conversation>(
        `/conversations/${encodeURIComponent(conversationId)}`,
        { title }
      );
    }

    await simulateMockLatency(110);
    const trimmed = title.trim();
    if (!trimmed) {
      throw new ApiClientError({
        message: 'Conversation title cannot be empty.',
        code: 'VALIDATION_ERROR',
        status: 400,
      });
    }

    let updated: Conversation | undefined;
    mockRepository.update((draft) => {
      const idx = draft.conversations.findIndex((c) => c.id === conversationId);
      if (idx === -1) return;
      updated = {
        ...draft.conversations[idx],
        title: trimmed,
        updatedAt: new Date().toISOString(),
      };
      draft.conversations[idx] = updated;
    });

    if (!updated) {
      throw new ApiClientError({
        message: 'Conversation not found.',
        code: 'CONVERSATION_NOT_FOUND',
        status: 404,
      });
    }
    return updated;
  },

  async clearMessages(conversationId: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.delete(`/conversations/${encodeURIComponent(conversationId)}/messages`);
      return;
    }

    await simulateMockLatency(100);
    mockRepository.update((draft) => {
      draft.messages = draft.messages.filter((m) => m.conversationId !== conversationId);
      const conv = draft.conversations.find((c) => c.id === conversationId);
      if (conv) {
        conv.updatedAt = new Date().toISOString();
        conv.messageCount = 0;
        conv.lastMessagePreview = 'Conversation cleared.';
      }
    });
  },

  async remove(conversationId: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.delete(`/conversations/${encodeURIComponent(conversationId)}`);
      return;
    }

    await simulateMockLatency(120);
    mockRepository.update((draft) => {
      draft.conversations = draft.conversations.filter((c) => c.id !== conversationId);
      draft.messages = draft.messages.filter((m) => m.conversationId !== conversationId);
    });
  },
};
