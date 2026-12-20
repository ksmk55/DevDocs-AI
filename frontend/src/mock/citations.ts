import type { Citation } from '../types';

export const INITIAL_CITATIONS: Record<string, Citation[]> = {
  'msg-auth-a1': [
    {
      id: 'cit-1',
      documentId: 'doc-auth-jwt',
      chunkId: 'chk-auth-2',
      projectId: 'proj-devdocs-api',
      filename: 'authentication-jwt.md',
      sectionOrPage: 'JWT Access & Refresh Token Cookies',
      excerpt:
        'On login (POST /api/auth/login), the server verifies the bcrypt digest and issues a 15-minute signed JWT access token inside an HttpOnly, SameSite=Lax cookie alongside a rotating refresh token stored as a SHA-256 hash in MongoDB.',
      relevanceScore: 0.96,
      matchType: 'keyword-demo',
    },
    {
      id: 'cit-2',
      documentId: 'doc-auth-jwt',
      chunkId: 'chk-auth-3',
      projectId: 'proj-devdocs-api',
      filename: 'authentication-jwt.md',
      sectionOrPage: 'CSRF Protection & Rate Limiting',
      excerpt:
        'Cookie-authenticated state-changing endpoints require an explicit X-CSRF-Token header matching the signed CSRF token and enforce IP/account rate limiting on /api/auth/login and /api/auth/register.',
      relevanceScore: 0.91,
      matchType: 'keyword-demo',
    },
    {
      id: 'cit-3',
      documentId: 'doc-arch-overview',
      chunkId: 'chk-arch-4',
      projectId: 'proj-devdocs-api',
      filename: 'architecture-overview.md',
      sectionOrPage: 'Project-Scoped Authorization Boundaries',
      excerpt:
        'Every retrieval, search, and conversation endpoint verifies `project.ownerId === req.user.id` at the service and database query boundary so vector search never returns chunks belonging to another user.',
      relevanceScore: 0.87,
      matchType: 'keyword-demo',
    },
  ],
  'msg-db-a1': [
    {
      id: 'cit-4',
      documentId: 'doc-mongodb-schema',
      chunkId: 'chk-mongo-1',
      projectId: 'proj-devdocs-api',
      filename: 'mongodb-schema-guide.pdf',
      sectionOrPage: 'Page 1 — Primary MongoDB Collections',
      excerpt:
        'Database configuration uses MongoDB with Mongoose schemas for users, projects, documents, document_chunks, conversations, messages, processing_jobs, github_repositories, and ai_usage_records.',
      relevanceScore: 0.95,
      matchType: 'keyword-demo',
    },
    {
      id: 'cit-5',
      documentId: 'doc-mongodb-schema',
      chunkId: 'chk-mongo-2',
      projectId: 'proj-devdocs-api',
      filename: 'mongodb-schema-guide.pdf',
      sectionOrPage: 'Page 4 — DocumentChunk Schema & Vector Dimensions',
      excerpt:
        'Each DocumentChunk document stores documentId, projectId, chunkIndex, sectionHeading, pageNumber, content, tokenCount, and a 768-dimension embedding vector matching Gemini text-embedding-004.',
      relevanceScore: 0.93,
      matchType: 'keyword-demo',
    },
  ],
  'msg-wh-a1': [
    {
      id: 'cit-6',
      documentId: 'doc-webhooks',
      chunkId: 'chk-wh-1',
      projectId: 'proj-pulsepay-sdk',
      filename: 'webhooks-verification.md',
      sectionOrPage: 'HMAC-SHA256 Header Format',
      excerpt:
        'PulsePay signs every webhook HTTP POST using the PulsePay-Signature header formatted as t=<unix_seconds>,v1=<hex_hmac>. Verification must read the unparsed raw request body bytes.',
      relevanceScore: 0.97,
      matchType: 'keyword-demo',
    },
    {
      id: 'cit-7',
      documentId: 'doc-webhooks',
      chunkId: 'chk-wh-2',
      projectId: 'proj-pulsepay-sdk',
      filename: 'webhooks-verification.md',
      sectionOrPage: 'Replay Attack Tolerance Window',
      excerpt:
        'Compare computed digests with crypto.timingSafeEqual to prevent timing side channels and reject webhook timestamps older than 300 seconds.',
      relevanceScore: 0.92,
      matchType: 'keyword-demo',
    },
  ],
};
