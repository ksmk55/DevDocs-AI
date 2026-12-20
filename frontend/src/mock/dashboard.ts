import type { ChecklistItem, ConversationActivityPoint, TimeSeriesPoint } from '../types';

export const MOCK_DOCUMENTS_OVER_TIME: TimeSeriesPoint[] = [
  { date: 'Dec 10', documents: 2, chunks: 7 },
  { date: 'Dec 11', documents: 4, chunks: 13 },
  { date: 'Dec 12', documents: 5, chunks: 16 },
  { date: 'Dec 13', documents: 7, chunks: 21 },
  { date: 'Dec 14', documents: 8, chunks: 23 },
  { date: 'Dec 15', documents: 10, chunks: 25 },
  { date: 'Dec 16', documents: 11, chunks: 25 },
];

export const MOCK_CONVERSATION_ACTIVITY: ConversationActivityPoint[] = [
  { day: 'Mon', queries: 4, conversations: 1 },
  { day: 'Tue', queries: 6, conversations: 2 },
  { day: 'Wed', queries: 9, conversations: 2 },
  { day: 'Thu', queries: 7, conversations: 1 },
  { day: 'Fri', queries: 12, conversations: 3 },
  { day: 'Sat', queries: 5, conversations: 1 },
  { day: 'Sun', queries: 8, conversations: 2 },
];

export const INITIAL_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk-step-1',
    title: 'Explore a sample project workspace',
    description: 'Inspect DevDocs Core API docs, chunks, and architecture overview.',
    completed: true,
    actionLabel: 'Open Project',
    route: '/projects/proj-devdocs-api',
  },
  {
    id: 'chk-step-2',
    title: 'Upload a Markdown or text file',
    description: 'Test drag-and-drop demo upload with simulated 7-stage processing.',
    completed: false,
    actionLabel: 'Upload Document',
    route: '/documents',
  },
  {
    id: 'chk-step-3',
    title: 'Ask the AI Assistant with citations',
    description: 'Query project documentation and click citation cards to preview sources.',
    completed: true,
    actionLabel: 'Open Assistant',
    route: '/assistant',
  },
  {
    id: 'chk-step-4',
    title: 'Retry a failed processing job',
    description: 'Reprocess deployment-runbook.txt to watch simulated stage recovery.',
    completed: false,
    actionLabel: 'Inspect Job',
    route: '/documents/doc-deploy-runbook',
  },
];
