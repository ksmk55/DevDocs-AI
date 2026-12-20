import { MOCK_CONVERSATION_ACTIVITY, MOCK_DOCUMENTS_OVER_TIME } from '../mock/dashboard';
import { mockRepository } from '../mock/repository';
import type { ActivityEvent, DashboardData, NotificationItem } from '../types';
import { API_CONFIG, apiClient, simulateMockLatency } from './apiClient';

export const dashboardService = {
  async getDashboardData(): Promise<DashboardData> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<DashboardData>('/dashboard/metrics');
    }

    await simulateMockLatency(140);
    const state = mockRepository.getState();

    const totalProjects = state.projects.length;
    const totalDocuments = state.documents.length;
    const indexedDocuments = state.documents.filter((d) => d.status === 'Indexed').length;
    const processingDocuments = state.documents.filter(
      (d) => d.status === 'Processing' || d.status === 'Uploaded'
    ).length;
    const failedDocuments = state.documents.filter((d) => d.status === 'Failed').length;
    const indexedChunks = state.chunks.length;
    const totalConversations = state.conversations.length;
    const recentAiQueries = state.messages.filter((m) => m.role === 'user').length;

    const projectActivitySeries = state.projects.slice(0, 6).map((p) => {
      const queries = state.conversations
        .filter((c) => c.projectId === p.id)
        .reduce((acc, c) => acc + Math.max(1, Math.floor(c.messageCount / 2)), 0);
      return {
        project: p.name.length > 16 ? `${p.name.slice(0, 14)}…` : p.name,
        documents: p.documentCount,
        queries,
        color: p.color,
      };
    });

    const frequentlyAccessedProjectIds = [...state.projects]
      .sort((a, b) => b.chunkCount - a.chunkCount)
      .slice(0, 3)
      .map((p) => p.id);

    const dynamicDocsSeries = [...MOCK_DOCUMENTS_OVER_TIME];
    if (dynamicDocsSeries.length > 0) {
      dynamicDocsSeries[dynamicDocsSeries.length - 1] = {
        date: 'Today',
        documents: totalDocuments,
        chunks: indexedChunks,
      };
    }

    return {
      metrics: {
        totalProjects,
        indexedDocuments,
        totalDocuments,
        indexedChunks,
        totalConversations,
        recentAiQueries,
        processingDocuments,
        failedDocuments,
      },
      documentsOverTime: dynamicDocsSeries,
      projectActivitySeries,
      conversationActivitySeries: MOCK_CONVERSATION_ACTIVITY,
      frequentlyAccessedProjectIds,
      checklist: state.checklist,
    };
  },

  async listActivity(projectId?: string): Promise<ActivityEvent[]> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<ActivityEvent[]>('/dashboard/activity', {
        params: projectId && projectId !== 'all' ? { projectId } : undefined,
      });
    }

    await simulateMockLatency(110);
    const events = mockRepository.getState().activity;
    if (projectId && projectId !== 'all') {
      return events.filter((e) => e.projectId === projectId);
    }
    return [...events];
  },

  async toggleChecklistItem(itemId: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.patch(`/dashboard/checklist/${encodeURIComponent(itemId)}`);
      return;
    }
    await simulateMockLatency(60);
    mockRepository.update((draft) => {
      const target = draft.checklist.find((item) => item.id === itemId);
      if (target) {
        target.completed = !target.completed;
      }
    });
  },

  async listNotifications(): Promise<NotificationItem[]> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<NotificationItem[]>('/dashboard/notifications');
    }
    return [...mockRepository.getState().notifications];
  },

  async markAllNotificationsRead(): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.post('/dashboard/notifications/read');
      return;
    }
    mockRepository.update((draft) => {
      draft.notifications = draft.notifications.map((n) => ({ ...n, read: true }));
    });
  },
};
