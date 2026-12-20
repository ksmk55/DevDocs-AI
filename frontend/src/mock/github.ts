import type { GitHubRepositoryDemo } from '../types';

export const INITIAL_GITHUB_REPOS: GitHubRepositoryDemo[] = [
  {
    id: 'gh-repo-1',
    projectId: 'proj-devdocs-api',
    repoUrl: 'https://github.com/devdocs-demo/devdocs-core-api',
    owner: 'devdocs-demo',
    name: 'devdocs-core-api',
    branch: 'main',
    visibility: 'public',
    estimatedDocsCount: 24,
    lastCheckedAt: '2026-12-16T10:00:00Z',
    status: 'phase2_unavailable',
    ignoredPatterns: ['node_modules/**', 'dist/**', '.git/**', '.env*', '*.pem', '*.key'],
  },
  {
    id: 'gh-repo-2',
    projectId: 'proj-pulsepay-sdk',
    repoUrl: 'https://github.com/devdocs-demo/pulsepay-node-sdk',
    owner: 'devdocs-demo',
    name: 'pulsepay-node-sdk',
    branch: 'main',
    visibility: 'private',
    estimatedDocsCount: 16,
    lastCheckedAt: '2026-12-15T16:40:00Z',
    status: 'phase2_unavailable',
    ignoredPatterns: ['node_modules/**', 'coverage/**', '.git/**', '.env*', 'secrets/**'],
  },
];
