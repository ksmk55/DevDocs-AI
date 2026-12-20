import mongoose from 'mongoose';
import { ActivityEventModel } from '../models/ActivityEvent.js';
import { AppSettingsModel } from '../models/AppSettings.js';
import { ConversationModel } from '../models/Conversation.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { MessageModel } from '../models/Message.js';
import { projectRepository } from '../repositories/projectRepository.js';

export const dashboardService = {
  async getMetricsAndCharts(ownerId: string) {
    const ownerObjectId = new mongoose.Types.ObjectId(ownerId);

    const [projects, documents, chunkCount, totalConversations, recentAiQueries, settings] =
      await Promise.all([
        projectRepository.listByOwner(ownerId, { sortBy: 'updated' }),
        DocumentModel.find({ ownerId: ownerObjectId }).select('status createdAt projectId').lean(),
        DocumentChunkModel.countDocuments({ ownerId: ownerObjectId }),
        ConversationModel.countDocuments({ ownerId: ownerObjectId }),
        MessageModel.countDocuments({ ownerId: ownerObjectId, role: 'user' }),
        AppSettingsModel.findOne({ ownerId: ownerObjectId }).lean(),
      ]);

    const indexedDocuments = documents.filter((d) => d.status === 'Indexed').length;
    const processingDocuments = documents.filter(
      (d) => d.status === 'Processing' || d.status === 'Uploaded'
    ).length;
    const failedDocuments = documents.filter((d) => d.status === 'Failed').length;

    const days: Array<{ date: string; documents: number; chunks: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      endOfDay.setDate(endOfDay.getDate() - offset);
      const label =
        offset === 0
          ? 'Today'
          : endOfDay.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const docsUpToDay = documents.filter((d) => d.createdAt <= endOfDay).length;
      days.push({
        date: label,
        documents: docsUpToDay,
        chunks:
          documents.length > 0
            ? Math.round((docsUpToDay / documents.length) * chunkCount)
            : 0,
      });
    }

    const conversations = await ConversationModel.find({ ownerId: ownerObjectId })
      .select('projectId messageCount updatedAt')
      .lean();

    const projectActivitySeries = projects.slice(0, 6).map((p) => {
      const queries = conversations
        .filter((c) => c.projectId.toString() === p.id)
        .reduce((acc, c) => acc + Math.max(0, Math.floor(c.messageCount / 2)), 0);
      return {
        project: p.name.length > 16 ? `${p.name.slice(0, 14)}…` : p.name,
        documents: p.documentCount,
        queries,
        color: p.color,
      };
    });

    const userMessages = await MessageModel.find({
      ownerId: ownerObjectId,
      role: 'user',
    })
      .select('createdAt')
      .lean();

    const conversationActivitySeries = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      dayStart.setDate(dayStart.getDate() - offset);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      const dayQueries = userMessages.filter(
        (m) => m.createdAt >= dayStart && m.createdAt <= dayEnd
      ).length;
      const dayConvs = conversations.filter(
        (c) => c.updatedAt >= dayStart && c.updatedAt <= dayEnd
      ).length;

      conversationActivitySeries.push({
        day: dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
        queries: dayQueries,
        conversations: dayConvs,
      });
    }

    const frequentlyAccessedProjectIds = [...projects]
      .sort((a, b) => b.chunkCount - a.chunkCount)
      .slice(0, 3)
      .map((p) => p.id);

    const toggledSet = new Set(settings?.completedChecklistIds ?? []);

    const checklist = [
      {
        id: 'chk-step-1',
        title: 'Create or inspect a project workspace',
        description: 'Organize documentation and chunks inside dedicated project boundaries.',
        completed: toggledSet.has('chk-step-1') || projects.length > 0,
        actionLabel: 'Projects',
        route: '/projects',
      },
      {
        id: 'chk-step-2',
        title: 'Upload & index a PDF, Markdown, or text file',
        description: 'Files are parsed, chunked, embedded, and stored in MongoDB.',
        completed: toggledSet.has('chk-step-2') || indexedDocuments > 0,
        actionLabel: 'Upload Doc',
        route: '/documents',
      },
      {
        id: 'chk-step-3',
        title: 'Ask the grounded AI Assistant',
        description: 'Query indexed chunks and verify citations in the source preview drawer.',
        completed: toggledSet.has('chk-step-3') || recentAiQueries > 0,
        actionLabel: 'Assistant',
        route: '/assistant',
      },
      {
        id: 'chk-step-4',
        title: 'Review processing jobs or connect GitHub',
        description: 'Monitor failed jobs or sync public/authorized repository documentation.',
        completed: toggledSet.has('chk-step-4') || (failedDocuments === 0 && documents.length > 0),
        actionLabel: 'GitHub',
        route: '/github',
      },
    ];

    return {
      metrics: {
        totalProjects: projects.length,
        indexedDocuments,
        totalDocuments: documents.length,
        indexedChunks: chunkCount,
        totalConversations,
        recentAiQueries,
        processingDocuments,
        failedDocuments,
      },
      documentsOverTime: days,
      projectActivitySeries,
      conversationActivitySeries,
      frequentlyAccessedProjectIds,
      checklist,
    };
  },

  async toggleChecklistItem(ownerId: string, itemId: string): Promise<string[]> {
    const doc = await AppSettingsModel.findOne({ ownerId });
    const current = new Set(doc?.completedChecklistIds ?? []);
    if (current.has(itemId)) {
      current.delete(itemId);
    } else {
      current.add(itemId);
    }
    const next = [...current];
    await AppSettingsModel.findOneAndUpdate(
      { ownerId },
      { $set: { completedChecklistIds: next } },
      { upsert: true }
    );
    return next;
  },

  async listActivity(ownerId: string, projectId?: string) {
    const query: Record<string, unknown> = { ownerId: new mongoose.Types.ObjectId(ownerId) };
    if (projectId && projectId !== 'all') {
      if (!mongoose.isValidObjectId(projectId)) return [];
      query.projectId = new mongoose.Types.ObjectId(projectId);
    }

    const events = await ActivityEventModel.find(query).sort({ createdAt: -1 }).limit(60).lean();
    return events.map((e) => ({
      id: e._id.toString(),
      projectId: e.projectId?.toString(),
      documentId: e.documentId?.toString(),
      conversationId: e.conversationId?.toString(),
      type: e.type,
      title: e.title,
      description: e.description,
      actorName: e.actorName,
      timestamp: e.createdAt.toISOString(),
      status: e.status,
    }));
  },

  async listNotifications(ownerId: string) {
    const [events, settings] = await Promise.all([
      ActivityEventModel.find({ ownerId }).sort({ createdAt: -1 }).limit(10).lean(),
      AppSettingsModel.findOne({ ownerId }).select('notificationsReadAt').lean(),
    ]);
    const readAt = settings?.notificationsReadAt ? settings.notificationsReadAt.getTime() : 0;

    return events.map((e) => ({
      id: e._id.toString(),
      title: e.title,
      message: e.description,
      timestamp: e.createdAt.toISOString(),
      read: e.createdAt.getTime() <= readAt,
      type: e.status,
      link: e.documentId
        ? `/documents/${e.documentId.toString()}`
        : e.projectId
        ? `/projects/${e.projectId.toString()}`
        : '/activity',
    }));
  },

  async markAllNotificationsRead(ownerId: string): Promise<void> {
    await AppSettingsModel.findOneAndUpdate(
      { ownerId },
      { $set: { notificationsReadAt: new Date() } },
      { upsert: true }
    );
  },
};
