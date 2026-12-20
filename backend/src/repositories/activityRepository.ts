import { ActivityEventModel } from '../models/ActivityEvent.js';

export interface RecordActivityInput {
  ownerId: string;
  projectId?: string;
  documentId?: string;
  conversationId?: string;
  type:
    | 'project_created'
    | 'project_updated'
    | 'document_uploaded'
    | 'document_indexed'
    | 'document_failed'
    | 'document_reprocessed'
    | 'document_deleted'
    | 'ai_query'
    | 'conversation_created'
    | 'github_sync';
  title: string;
  description: string;
  actorName: string;
  status?: 'success' | 'info' | 'warning' | 'error';
}

export const activityRepository = {
  async record(input: RecordActivityInput): Promise<void> {
    await ActivityEventModel.create({
      ownerId: input.ownerId,
      projectId: input.projectId,
      documentId: input.documentId,
      conversationId: input.conversationId,
      type: input.type,
      title: input.title,
      description: input.description,
      actorName: input.actorName,
      status: input.status ?? 'info',
    });
  },
};
