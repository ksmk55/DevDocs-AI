import type {
  ActivityEvent,
  AppSettings,
  ChecklistItem,
  ChatMessage,
  Conversation,
  DocumentChunk,
  DocumentRecord,
  GitHubRepositoryDemo,
  NotificationItem,
  Project,
  User,
} from '../types';
import { INITIAL_ACTIVITY, INITIAL_NOTIFICATIONS } from './activity';
import { INITIAL_CHUNKS } from './chunks';
import { INITIAL_CONVERSATIONS } from './conversations';
import { INITIAL_CHECKLIST } from './dashboard';
import { INITIAL_DOCUMENTS } from './documents';
import { INITIAL_GITHUB_REPOS } from './github';
import { INITIAL_MESSAGES } from './messages';
import { INITIAL_PROJECTS } from './projects';
import { DEFAULT_APP_SETTINGS, INITIAL_USERS } from './users';

export interface MockStoreState {
  users: User[];
  projects: Project[];
  documents: DocumentRecord[];
  chunks: DocumentChunk[];
  conversations: Conversation[];
  messages: ChatMessage[];
  activity: ActivityEvent[];
  notifications: NotificationItem[];
  githubRepos: GitHubRepositoryDemo[];
  checklist: ChecklistItem[];
  recentSearches: string[];
  settings: AppSettings;
}

const STORAGE_KEY = 'devdocs_ai_demo_store_v1';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createDefaultState(): MockStoreState {
  return deepClone({
    users: INITIAL_USERS,
    projects: INITIAL_PROJECTS,
    documents: INITIAL_DOCUMENTS,
    chunks: INITIAL_CHUNKS,
    conversations: INITIAL_CONVERSATIONS,
    messages: INITIAL_MESSAGES,
    activity: INITIAL_ACTIVITY,
    notifications: INITIAL_NOTIFICATIONS,
    githubRepos: INITIAL_GITHUB_REPOS,
    checklist: INITIAL_CHECKLIST,
    recentSearches: ['JWT access token', 'MongoDB vector index', 'webhook signature', 'idempotency key'],
    settings: DEFAULT_APP_SETTINGS,
  });
}

function syncProjectMetrics(state: MockStoreState): void {
  state.projects = state.projects.map((project) => {
    const projectDocs = state.documents.filter((doc) => doc.projectId === project.id);
    const indexedDocs = projectDocs.filter((doc) => doc.status === 'Indexed');
    const hasProcessing = projectDocs.some((doc) => doc.status === 'Processing' || doc.status === 'Uploaded');
    const hasFailed = projectDocs.some((doc) => doc.status === 'Failed');
    const projectChunks = state.chunks.filter((chunk) => chunk.projectId === project.id);

    return {
      ...project,
      documentCount: projectDocs.length,
      indexedDocumentCount: indexedDocs.length,
      chunkCount: projectChunks.length,
      processingStatus: hasFailed ? 'attention' : hasProcessing ? 'processing' : 'idle',
    };
  });
}

function syncConversationMetrics(state: MockStoreState): void {
  state.conversations = state.conversations.map((conversation) => {
    const convMessages = state.messages
      .filter((msg) => msg.conversationId === conversation.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const last = convMessages[convMessages.length - 1];
    return {
      ...conversation,
      messageCount: convMessages.length,
      lastMessagePreview: last
        ? last.content.replace(/[#`*]/g, '').slice(0, 160)
        : 'No messages yet — ask a question to begin.',
    };
  });
}

function loadInitialState(): MockStoreState {
  const fallback = createDefaultState();
  syncProjectMetrics(fallback);
  syncConversationMetrics(fallback);

  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<MockStoreState>;
    const hydrated: MockStoreState = {
      users: parsed.users ?? fallback.users,
      projects: parsed.projects ?? fallback.projects,
      documents: parsed.documents ?? fallback.documents,
      chunks: parsed.chunks ?? fallback.chunks,
      conversations: parsed.conversations ?? fallback.conversations,
      messages: parsed.messages ?? fallback.messages,
      activity: parsed.activity ?? fallback.activity,
      notifications: parsed.notifications ?? fallback.notifications,
      githubRepos: parsed.githubRepos ?? fallback.githubRepos,
      checklist: parsed.checklist ?? fallback.checklist,
      recentSearches: parsed.recentSearches ?? fallback.recentSearches,
      settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
    };
    syncProjectMetrics(hydrated);
    syncConversationMetrics(hydrated);
    return hydrated;
  } catch {
    return fallback;
  }
}

class MockRepository {
  private state: MockStoreState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = loadInitialState();
  }

  getState(): MockStoreState {
    return this.state;
  }

  update(mutator: (draft: MockStoreState) => void): MockStoreState {
    const draft = deepClone(this.state);
    mutator(draft);
    syncProjectMetrics(draft);
    syncConversationMetrics(draft);
    this.state = draft;
    this.persist();
    this.emit();
    return this.state;
  }

  reset(): MockStoreState {
    const fresh = createDefaultState();
    syncProjectMetrics(fresh);
    syncConversationMetrics(fresh);
    this.state = fresh;
    this.persist();
    this.emit();
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }
}

export const mockRepository = new MockRepository();
