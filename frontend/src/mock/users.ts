import type { AppSettings, User } from '../types';

export const DEMO_ACCOUNT_CREDENTIALS = {
  email: 'alex.mercer@devdocs.dev',
  password: 'DemoUser123!',
};

export const INITIAL_USERS: User[] = [
  {
    id: 'usr-demo-1',
    email: DEMO_ACCOUNT_CREDENTIALS.email,
    name: 'Alex Mercer',
    title: 'Senior Backend Architect',
    company: 'DevDocs AI (Demo Workspace)',
    avatarInitials: 'AM',
    createdAt: '2026-11-02T09:00:00Z',
    isDemo: true,
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  sidebarCollapsed: false,
  defaultProjectId: 'proj-devdocs-api',
  notifications: {
    processingComplete: true,
    processingFailed: true,
    weeklyDigest: false,
    querySuggestions: true,
  },
  assistant: {
    showRelevanceScores: true,
    autoOpenFirstCitation: false,
    codeBlockWrap: false,
  },
  privacy: {
    retainLocalHistory: true,
    maskSensitivePatterns: true,
  },
};
