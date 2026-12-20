export const queryKeys = {
  dashboard: ['dashboard'] as const,
  activity: (projectId?: string) => ['activity', projectId ?? 'all'] as const,
  notifications: ['notifications'] as const,
  projects: (params?: unknown) => ['projects', params ?? {}] as const,
  project: (projectId: string) => ['project', projectId] as const,
  documents: (params?: unknown) => ['documents', params ?? {}] as const,
  document: (documentId: string) => ['document', documentId] as const,
  conversations: (params?: unknown) => ['conversations', params ?? {}] as const,
  conversation: (conversationId: string) => ['conversation', conversationId] as const,
  search: (params?: unknown) => ['search', params ?? {}] as const,
  githubRepos: ['githubRepos'] as const,
  settings: ['settings'] as const,
};
