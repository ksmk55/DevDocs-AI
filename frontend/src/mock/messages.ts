import type { ChatMessage } from '../types';
import { INITIAL_CITATIONS } from './citations';

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-auth-q1',
    conversationId: 'conv-auth-flow',
    role: 'user',
    content: 'How does authentication work in this project?',
    createdAt: '2026-12-15T14:00:00Z',
    citations: [],
    status: 'complete',
  },
  {
    id: 'msg-auth-a1',
    conversationId: 'conv-auth-flow',
    role: 'assistant',
    content: `Based on your indexed documentation in **DevDocs Core API** *(demo RAG response)*, authentication relies on stateless short-lived JWTs paired with rotating refresh tokens and strict ownership checks:

### 1. Password Verification & Token Issuance
- \`POST /api/auth/login\` verifies the password hash in constant time (\`bcrypt\`, cost factor 12).
- The server sets a **15-minute JWT access token** inside an \`HttpOnly\`, \`SameSite=Lax\` cookie alongside a rotating refresh token persisted as a SHA-256 hash in MongoDB.

\`\`\`typescript
res.cookie('devdocs_access', accessToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 15 * 60 * 1000,
});
\`\`\`

### 2. CSRF & Rate Limiting
- State-changing requests authenticated via cookies require an explicit \`X-CSRF-Token\` header matching the signed CSRF token.
- Auth endpoints apply IP and account rate limiting.

### 3. Project-Level Isolation
- Every query, document, and search endpoint verifies \`project.ownerId === req.user.id\` before accessing MongoDB collections or vector chunks.`,
    createdAt: '2026-12-15T14:00:04Z',
    citations: INITIAL_CITATIONS['msg-auth-a1'],
    followUpSuggestions: [
      'Which API handles user registration?',
      'How are logout and token revocation handled?',
      'Explain the database schema.',
    ],
    status: 'complete',
    modelLabel: 'Phase 1 Demo Assistant (Mock Grounding)',
  },
  {
    id: 'msg-db-q1',
    conversationId: 'conv-mongo-vectors',
    role: 'user',
    content: 'Where is database configuration documented and how are vectors stored?',
    createdAt: '2026-12-14T16:30:00Z',
    citations: [],
    status: 'complete',
  },
  {
    id: 'msg-db-a1',
    conversationId: 'conv-mongo-vectors',
    role: 'assistant',
    content: `Database persistence and vector indexing are documented in **mongodb-schema-guide.pdf** *(demo RAG response)*:

- **Primary Database**: MongoDB 7+ via Mongoose ODM with collections for \`users\`, \`projects\`, \`documents\`, \`document_chunks\`, \`conversations\`, \`messages\`, \`processing_jobs\`, \`github_repositories\`, and \`ai_usage_records\`.
- **Vector Storage**: Each \`DocumentChunk\` stores \`documentId\`, \`projectId\`, \`chunkIndex\`, \`sectionHeading\`, \`pageNumber\`, \`content\`, \`tokenCount\`, and a **768-dimension embedding vector** matching Gemini \`text-embedding-004\`.
- **Tenant Pre-Filtering**: The Atlas Vector Search index (\`chunk_vector_idx\`) pre-filters by \`projectId\` before scoring cosine similarity so retrieval stays scoped to authorized projects.`,
    createdAt: '2026-12-14T16:30:03Z',
    citations: INITIAL_CITATIONS['msg-db-a1'],
    followUpSuggestions: [
      'What happens when a document is deleted or reprocessed?',
      'What top-K and similarity threshold does RAG use?',
    ],
    status: 'complete',
    modelLabel: 'Phase 1 Demo Assistant (Mock Grounding)',
  },
  {
    id: 'msg-wh-q1',
    conversationId: 'conv-pulsepay-webhooks',
    role: 'user',
    content: 'How should we verify PulsePay webhook signatures?',
    createdAt: '2026-12-16T09:10:00Z',
    citations: [],
    status: 'complete',
  },
  {
    id: 'msg-wh-a1',
    conversationId: 'conv-pulsepay-webhooks',
    role: 'assistant',
    content: `According to **webhooks-verification.md** *(demo RAG response)*:

1. Extract the \`t=\` timestamp and \`v1=\` hex signature from the \`PulsePay-Signature\` header.
2. Compute **HMAC-SHA256** over \`\${timestamp}.\${rawBody}\` using the **unparsed raw request body** bytes.
3. Compare digests using \`crypto.timingSafeEqual\` to prevent timing side-channel attacks.
4. Reject webhook payloads older than **300 seconds** to protect against replay attacks.`,
    createdAt: '2026-12-16T09:10:03Z',
    citations: INITIAL_CITATIONS['msg-wh-a1'],
    followUpSuggestions: [
      'How do idempotency keys handle retries?',
      'What HTTP status should the webhook handler return?',
    ],
    status: 'complete',
    modelLabel: 'Phase 1 Demo Assistant (Mock Grounding)',
  },
];
