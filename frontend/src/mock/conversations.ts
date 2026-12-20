import type { Conversation } from '../types';

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-auth-flow',
    projectId: 'proj-devdocs-api',
    title: 'How does authentication and CSRF protection work?',
    createdAt: '2026-12-15T14:00:00Z',
    updatedAt: '2026-12-15T14:06:00Z',
    messageCount: 2,
    lastMessagePreview:
      'Authentication combines bcrypt password hashing (cost 12), 15-minute JWT access tokens in HttpOnly cookies, rotating SHA-256 refresh tokens, and X-CSRF-Token validation...',
    isPinned: true,
  },
  {
    id: 'conv-mongo-vectors',
    projectId: 'proj-devdocs-api',
    title: 'MongoDB collections and vector index configuration',
    createdAt: '2026-12-14T16:30:00Z',
    updatedAt: '2026-12-14T16:34:00Z',
    messageCount: 2,
    lastMessagePreview:
      'The backend uses MongoDB 7+ with Mongoose ODM and an Atlas Vector Search index named chunk_vector_idx configured with 768-dimension cosine similarity...',
    isPinned: false,
  },
  {
    id: 'conv-pulsepay-webhooks',
    projectId: 'proj-pulsepay-sdk',
    title: 'Verifying PulsePay webhook signatures safely',
    createdAt: '2026-12-16T09:10:00Z',
    updatedAt: '2026-12-16T09:14:00Z',
    messageCount: 2,
    lastMessagePreview:
      'Verify the PulsePay-Signature header using HMAC-SHA256 over the unparsed raw request body, compare via crypto.timingSafeEqual, and enforce a 300s replay window...',
    isPinned: false,
  },
];
