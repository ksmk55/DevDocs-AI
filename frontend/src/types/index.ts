export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  email: string;
  name: string;
  title: string;
  company: string;
  avatarInitials: string;
  createdAt: string;
  isDemo: boolean;
}

export interface AuthSession {
  user: User;
  token: string;
  expiresAt: string;
  isDemo: boolean;
}

export type ProjectProcessingStatus = 'idle' | 'processing' | 'attention';

export type ProjectIconName = 'layers' | 'shield' | 'cpu' | 'palette' | 'terminal' | 'database' | 'book' | 'rocket';

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: ProjectIconName;
  documentCount: number;
  indexedDocumentCount: number;
  chunkCount: number;
  processingStatus: ProjectProcessingStatus;
  recentActivityAt: string;
  createdAt: string;
  updatedAt: string;
  isPinned: boolean;
  defaultChunkSize: number;
  defaultOverlap: number;
}

export type DocumentFileType = 'pdf' | 'md' | 'txt';
export type DocumentStatus = 'Uploaded' | 'Processing' | 'Indexed' | 'Failed';

export type ProcessingStageKey =
  | 'file_received'
  | 'text_extraction'
  | 'text_cleaning'
  | 'chunk_generation'
  | 'embedding_generation'
  | 'vector_indexing'
  | 'completed';

export type ProcessingStageState = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface ProcessingStageItem {
  key: ProcessingStageKey;
  label: string;
  description: string;
  state: ProcessingStageState;
  timestamp?: string;
  detail?: string;
}

export interface DocumentRecord {
  id: string;
  projectId: string;
  filename: string;
  fileType: DocumentFileType;
  sizeBytes: number;
  uploadedAt: string;
  updatedAt: string;
  status: DocumentStatus;
  chunkCount: number;
  pageCount?: number;
  errorMessage?: string;
  currentStageIndex: number;
  stages: ProcessingStageItem[];
  extractedPreview: string;
  rawContent: string;
  isDemo: boolean;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  projectId: string;
  chunkIndex: number;
  sectionHeading: string;
  pageNumber?: number;
  content: string;
  tokenCount: number;
  charCount: number;
  createdAt: string;
}

export interface Citation {
  id: string;
  documentId: string;
  chunkId: string;
  projectId: string;
  filename: string;
  sectionOrPage: string;
  excerpt: string;
  relevanceScore: number;
  matchType: 'keyword-demo' | 'semantic-phase2';
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  citations: Citation[];
  followUpSuggestions?: string[];
  status: 'complete' | 'error';
  errorMessage?: string;
  modelLabel?: string;
}

export interface Conversation {
  id: string;
  projectId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessagePreview: string;
  isPinned?: boolean;
}

export type ActivityEventType =
  | 'project_created'
  | 'project_updated'
  | 'document_uploaded'
  | 'document_indexed'
  | 'document_failed'
  | 'document_reprocessed'
  | 'document_deleted'
  | 'ai_query'
  | 'conversation_created'
  | 'github_preview';

export interface ActivityEvent {
  id: string;
  projectId?: string;
  documentId?: string;
  conversationId?: string;
  type: ActivityEventType;
  title: string;
  description: string;
  actorName: string;
  timestamp: string;
  status: 'success' | 'info' | 'warning' | 'error';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'info' | 'success' | 'warning' | 'error';
  link?: string;
}

export interface SearchResult {
  id: string;
  documentId: string;
  chunkId: string;
  projectId: string;
  projectName: string;
  projectColor: string;
  filename: string;
  fileType: DocumentFileType;
  sectionHeading: string;
  pageNumber?: number;
  excerpt: string;
  matchedTerms: string[];
  relevanceScore: number;
  matchLabel: string;
}

export interface GitHubRepositoryDemo {
  id: string;
  projectId: string;
  repoUrl: string;
  owner: string;
  name: string;
  branch: string;
  visibility: 'public' | 'private';
  estimatedDocsCount: number;
  lastCheckedAt: string;
  status: 'phase2_unavailable' | 'preview_validated';
  ignoredPatterns: string[];
}

export interface AppSettings {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  defaultProjectId: string;
  notifications: {
    processingComplete: boolean;
    processingFailed: boolean;
    weeklyDigest: boolean;
    querySuggestions: boolean;
  };
  assistant: {
    showRelevanceScores: boolean;
    autoOpenFirstCitation: boolean;
    codeBlockWrap: boolean;
  };
  privacy: {
    retainLocalHistory: boolean;
    maskSensitivePatterns: boolean;
  };
}

export interface TimeSeriesPoint {
  date: string;
  documents: number;
  chunks: number;
}

export interface ProjectActivityPoint {
  project: string;
  documents: number;
  queries: number;
  color: string;
}

export interface ConversationActivityPoint {
  day: string;
  queries: number;
  conversations: number;
}

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  actionLabel: string;
  route: string;
}

export interface DashboardMetrics {
  totalProjects: number;
  indexedDocuments: number;
  totalDocuments: number;
  indexedChunks: number;
  totalConversations: number;
  recentAiQueries: number;
  processingDocuments: number;
  failedDocuments: number;
}

export interface DashboardData {
  metrics: DashboardMetrics;
  documentsOverTime: TimeSeriesPoint[];
  projectActivitySeries: ProjectActivityPoint[];
  conversationActivitySeries: ConversationActivityPoint[];
  frequentlyAccessedProjectIds: string[];
  checklist: ChecklistItem[];
}

export interface ApiResponse<T> {
  data: T;
  meta?: {
    demoMode: boolean;
    timestamp: string;
    total?: number;
    page?: number;
    pageSize?: number;
  };
}
