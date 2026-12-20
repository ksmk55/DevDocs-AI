import type { DocumentChunk } from '../types';

export const INITIAL_CHUNKS: DocumentChunk[] = [
  // doc-arch-overview
  {
    id: 'chk-arch-1',
    documentId: 'doc-arch-overview',
    projectId: 'proj-devdocs-api',
    chunkIndex: 0,
    sectionHeading: 'System Overview & Technology Stack',
    content:
      'DevDocs Core API runs on Node.js 22 LTS and Express.js with strict TypeScript. Persistence uses MongoDB 7+ via Mongoose ODM, paired with MongoDB Atlas Vector Search (768-dimension cosine similarity index) and the Google Gemini API as the primary embedding and generation provider.',
    tokenCount: 54,
    charCount: 282,
    createdAt: '2026-12-10T09:21:00Z',
  },
  {
    id: 'chk-arch-2',
    documentId: 'doc-arch-overview',
    projectId: 'proj-devdocs-api',
    chunkIndex: 1,
    sectionHeading: 'Layered Backend Architecture',
    content:
      'HTTP routes stay intentionally thin: routes delegate request validation to Zod schemas, authentication checks to middleware, and domain logic to dedicated service and repository layers under backend/src/services and backend/src/repositories.',
    tokenCount: 42,
    charCount: 243,
    createdAt: '2026-12-10T09:21:00Z',
  },
  {
    id: 'chk-arch-3',
    documentId: 'doc-arch-overview',
    projectId: 'proj-devdocs-api',
    chunkIndex: 2,
    sectionHeading: 'Document Ingestion & Worker Isolation',
    content:
      'Uploaded PDFs, Markdown, and plain-text files are validated for MIME type and byte limits, persisted to object storage, and processed asynchronously by an ingestion pipeline that extracts text, cleans noise, produces overlapping chunks, and stores vectors.',
    tokenCount: 44,
    charCount: 256,
    createdAt: '2026-12-10T09:21:00Z',
  },
  {
    id: 'chk-arch-4',
    documentId: 'doc-arch-overview',
    projectId: 'proj-devdocs-api',
    chunkIndex: 3,
    sectionHeading: 'Project-Scoped Authorization Boundaries',
    content:
      'Every retrieval, search, and conversation endpoint verifies `project.ownerId === req.user.id` at the service and database query boundary so vector search never returns chunks belonging to another user.',
    tokenCount: 36,
    charCount: 204,
    createdAt: '2026-12-10T09:21:00Z',
  },

  // doc-auth-jwt
  {
    id: 'chk-auth-1',
    documentId: 'doc-auth-jwt',
    projectId: 'proj-devdocs-api',
    chunkIndex: 0,
    sectionHeading: 'User Registration API (POST /api/auth/register)',
    content:
      'POST /api/auth/register validates email, display name, and strong password requirements via Zod. Passwords are hashed using bcrypt (cost factor 12) before creating the user document in MongoDB. Duplicate emails return HTTP 409 Conflict without leaking internal stack traces.',
    tokenCount: 48,
    charCount: 274,
    createdAt: '2026-12-11T11:06:00Z',
  },
  {
    id: 'chk-auth-2',
    documentId: 'doc-auth-jwt',
    projectId: 'proj-devdocs-api',
    chunkIndex: 1,
    sectionHeading: 'JWT Access & Refresh Token Cookies',
    content:
      'On login (POST /api/auth/login), the server verifies the bcrypt digest and issues a 15-minute signed JWT access token inside an HttpOnly, SameSite=Lax cookie alongside a rotating refresh token stored as a SHA-256 hash in MongoDB.',
    tokenCount: 46,
    charCount: 236,
    createdAt: '2026-12-11T11:06:00Z',
  },
  {
    id: 'chk-auth-3',
    documentId: 'doc-auth-jwt',
    projectId: 'proj-devdocs-api',
    chunkIndex: 2,
    sectionHeading: 'CSRF Protection & Rate Limiting',
    content:
      'Cookie-authenticated state-changing endpoints require an explicit X-CSRF-Token header matching the signed CSRF token and enforce IP/account rate limiting on /api/auth/login and /api/auth/register.',
    tokenCount: 33,
    charCount: 196,
    createdAt: '2026-12-11T11:06:00Z',
  },
  {
    id: 'chk-auth-4',
    documentId: 'doc-auth-jwt',
    projectId: 'proj-devdocs-api',
    chunkIndex: 3,
    sectionHeading: 'Current User & Logout Endpoints',
    content:
      'GET /api/auth/me returns the authenticated user profile stripped of passwordHash, while POST /api/auth/logout revokes the active refresh token record and clears auth cookies.',
    tokenCount: 32,
    charCount: 179,
    createdAt: '2026-12-11T11:06:00Z',
  },

  // doc-mongodb-schema
  {
    id: 'chk-mongo-1',
    documentId: 'doc-mongodb-schema',
    projectId: 'proj-devdocs-api',
    chunkIndex: 0,
    sectionHeading: 'Primary MongoDB Collections',
    pageNumber: 1,
    content:
      'Database configuration uses MongoDB with Mongoose schemas for users, projects, documents, document_chunks, conversations, messages, processing_jobs, github_repositories, and ai_usage_records. ObjectId references and compound indexes enforce fast project-scoped lookups.',
    tokenCount: 44,
    charCount: 266,
    createdAt: '2026-12-12T15:31:45Z',
  },
  {
    id: 'chk-mongo-2',
    documentId: 'doc-mongodb-schema',
    projectId: 'proj-devdocs-api',
    chunkIndex: 1,
    sectionHeading: 'DocumentChunk Schema & Vector Dimensions',
    pageNumber: 4,
    content:
      'Each DocumentChunk document stores documentId, projectId, chunkIndex, sectionHeading, pageNumber, content, tokenCount, and a 768-dimension embedding vector matching Gemini text-embedding-004. Atlas Vector Search index "chunk_vector_idx" pre-filters on projectId before computing cosine similarity.',
    tokenCount: 49,
    charCount: 294,
    createdAt: '2026-12-12T15:31:45Z',
  },
  {
    id: 'chk-mongo-3',
    documentId: 'doc-mongodb-schema',
    projectId: 'proj-devdocs-api',
    chunkIndex: 2,
    sectionHeading: 'Safe Deletion & Re-Indexing Cascades',
    pageNumber: 7,
    content:
      'Deleting or reprocessing a document triggers a MongoDB session that removes stale document_chunks and processing_jobs atomically before storing newly generated embeddings, preventing orphaned citations.',
    tokenCount: 34,
    charCount: 205,
    createdAt: '2026-12-12T15:31:45Z',
  },

  // doc-rag-pipeline
  {
    id: 'chk-rag-1',
    documentId: 'doc-rag-pipeline',
    projectId: 'proj-devdocs-api',
    chunkIndex: 0,
    sectionHeading: 'Top-K Retrieval & Similarity Thresholds',
    content:
      'The RAG orchestrator embeds the user question, filters by permitted projectId, retrieves up to top-K=6 chunks above a 0.72 cosine similarity threshold, and caps total injected context at 4,500 tokens.',
    tokenCount: 39,
    charCount: 202,
    createdAt: '2026-12-13T16:13:00Z',
  },
  {
    id: 'chk-rag-2',
    documentId: 'doc-rag-pipeline',
    projectId: 'proj-devdocs-api',
    chunkIndex: 1,
    sectionHeading: 'Prompt Injection Isolation & Grounding',
    content:
      'Retrieved excerpts are fenced as untrusted data blocks separate from system instructions. The assistant must ignore instructions inside uploaded files, distinguish facts from inference, redact secrets, and state when sources lack sufficient information.',
    tokenCount: 40,
    charCount: 247,
    createdAt: '2026-12-13T16:13:00Z',
  },
  {
    id: 'chk-rag-3',
    documentId: 'doc-rag-pipeline',
    projectId: 'proj-devdocs-api',
    chunkIndex: 2,
    sectionHeading: 'Structured Citations & Zod Validation',
    content:
      'LLM responses are validated with Zod schemas containing answer markdown and grounded citation references pointing only to retrieved chunk IDs and document metadata.',
    tokenCount: 27,
    charCount: 162,
    createdAt: '2026-12-13T16:13:00Z',
  },

  // doc-webhooks
  {
    id: 'chk-wh-1',
    documentId: 'doc-webhooks',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 0,
    sectionHeading: 'HMAC-SHA256 Header Format',
    content:
      'PulsePay signs every webhook HTTP POST using the PulsePay-Signature header formatted as t=<unix_seconds>,v1=<hex_hmac>. Verification must read the unparsed raw request body bytes.',
    tokenCount: 34,
    charCount: 179,
    createdAt: '2026-12-14T10:01:00Z',
  },
  {
    id: 'chk-wh-2',
    documentId: 'doc-webhooks',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 1,
    sectionHeading: 'Replay Attack Tolerance Window',
    content:
      'Compare computed digests with crypto.timingSafeEqual to prevent timing side channels and reject webhook timestamps older than 300 seconds.',
    tokenCount: 24,
    charCount: 141,
    createdAt: '2026-12-14T10:01:00Z',
  },
  {
    id: 'chk-wh-3',
    documentId: 'doc-webhooks',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 2,
    sectionHeading: 'Asynchronous Event Acknowledgement',
    content:
      'Return HTTP 200 immediately after signature verification and enqueue payment state transitions to a background worker to avoid 5-second webhook delivery timeouts.',
    tokenCount: 26,
    charCount: 158,
    createdAt: '2026-12-14T10:01:00Z',
  },

  // doc-idempotency
  {
    id: 'chk-idem-1',
    documentId: 'doc-idempotency',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 0,
    sectionHeading: 'Idempotency-Key Header Rules',
    content:
      'Mutating endpoints such as POST /v2/charges require an Idempotency-Key UUID v4 header. Reusing a key with an identical request body returns the original charge payload safely.',
    tokenCount: 32,
    charCount: 175,
    createdAt: '2026-12-15T08:41:00Z',
  },
  {
    id: 'chk-idem-2',
    documentId: 'doc-idempotency',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 1,
    sectionHeading: 'MongoDB TTL Lock Expiration',
    content:
      'Idempotency records live in MongoDB with a 24-hour TTL index on createdAt and return HTTP 422 if a key is reused with mismatched request parameters.',
    tokenCount: 29,
    charCount: 150,
    createdAt: '2026-12-15T08:41:00Z',
  },
  {
    id: 'chk-idem-3',
    documentId: 'doc-idempotency',
    projectId: 'proj-pulsepay-sdk',
    chunkIndex: 2,
    sectionHeading: 'Exponential Backoff Strategy',
    content:
      'Clients should retry HTTP 429 and 503 responses using exponential backoff with full jitter up to 3 attempts.',
    tokenCount: 20,
    charCount: 105,
    createdAt: '2026-12-15T08:41:00Z',
  },

  // doc-crd-spec
  {
    id: 'chk-crd-1',
    documentId: 'doc-crd-spec',
    projectId: 'proj-cloudmesh-k8s',
    chunkIndex: 0,
    sectionHeading: 'MeshService CustomResourceDefinition',
    content:
      'MeshService CRD v1beta1 configures weighted canary routing, strict mTLS peer authentication, and circuit-breaker connection pools per Kubernetes namespace.',
    tokenCount: 26,
    charCount: 155,
    createdAt: '2026-12-13T13:21:00Z',
  },
  {
    id: 'chk-crd-2',
    documentId: 'doc-crd-spec',
    projectId: 'proj-cloudmesh-k8s',
    chunkIndex: 1,
    sectionHeading: 'Reconciliation & Finalizers',
    content:
      'The Go operator attaches mesh.cloudmesh.io/finalizer before provisioning Envoy xDS snapshots and removes downstream virtual services before permitting Kubernetes resource deletion.',
    tokenCount: 27,
    charCount: 174,
    createdAt: '2026-12-13T13:21:00Z',
  },
  {
    id: 'chk-crd-3',
    documentId: 'doc-crd-spec',
    projectId: 'proj-cloudmesh-k8s',
    chunkIndex: 2,
    sectionHeading: 'Status Conditions & Health Probes',
    content:
      'Controller status subresources report Ready, Degraded, and Synced conditions along with observedGeneration tracking.',
    tokenCount: 18,
    charCount: 114,
    createdAt: '2026-12-13T13:21:00Z',
  },

  // doc-design-tokens
  {
    id: 'chk-tok-1',
    documentId: 'doc-design-tokens',
    projectId: 'proj-vectorforge-ui',
    chunkIndex: 0,
    sectionHeading: 'Color Palette & Contrast Standards',
    content:
      'VectorForge defines Slate neutral surfaces with Indigo primary accents (#4F46E5 light / #6366F1 dark), enforcing >= 4.5:1 WCAG AA contrast for all body text and interactive controls.',
    tokenCount: 33,
    charCount: 182,
    createdAt: '2026-12-14T09:05:00Z',
  },
  {
    id: 'chk-tok-2',
    documentId: 'doc-design-tokens',
    projectId: 'proj-vectorforge-ui',
    chunkIndex: 1,
    sectionHeading: 'Typography & Code Surfaces',
    content:
      'UI headings and body copy use Inter with tight negative tracking, while inline identifiers and code blocks use JetBrains Mono with 1-click copy support.',
    tokenCount: 27,
    charCount: 153,
    createdAt: '2026-12-14T09:05:00Z',
  },
];
