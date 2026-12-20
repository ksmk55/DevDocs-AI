import type { DocumentRecord, ProcessingStageItem } from '../types';

export function buildStages(
  completedUpTo: number,
  failedAt?: number,
  timestampBase = '2026-12-15T10:00:00Z',
  isDemo = true
): ProcessingStageItem[] {
  const defs = [
    {
      key: 'file_received' as const,
      label: 'File received',
      description: 'Validated file extension, size limits, and demo payload metadata.',
    },
    {
      key: 'text_extraction' as const,
      label: 'Text extraction',
      description: 'Extracted raw text and structural headings from source document.',
    },
    {
      key: 'text_cleaning' as const,
      label: 'Text cleaning',
      description: 'Normalized whitespace, code fences, and stripped control artifacts.',
    },
    {
      key: 'chunk_generation' as const,
      label: 'Chunk generation',
      description: 'Split content into overlapping semantic sections with metadata.',
    },
    {
      key: 'embedding_generation' as const,
      label: 'Embedding generation',
      description: isDemo
        ? 'Simulated demo stage (real Gemini embeddings execute in Phase 2).'
        : 'Generated vector embeddings via configured AI provider.',
    },
    {
      key: 'vector_indexing' as const,
      label: 'Vector indexing',
      description: isDemo
        ? 'Simulated demo index registration (MongoDB Vector Search in Phase 2).'
        : 'Persisted vectors and metadata to vector store.',
    },
    {
      key: 'completed' as const,
      label: 'Completed',
      description: 'Document ready for retrieval and citation lookup.',
    },
  ];

  return defs.map((def, idx) => {
    if (failedAt !== undefined) {
      if (idx < failedAt) {
        return { ...def, state: 'completed', timestamp: timestampBase };
      }
      if (idx === failedAt) {
        return {
          ...def,
          state: 'failed',
          timestamp: timestampBase,
          detail: 'Encountered simulated stream parsing error',
        };
      }
      return { ...def, state: 'pending' };
    }

    if (idx < completedUpTo) {
      return { ...def, state: 'completed', timestamp: timestampBase };
    }
    if (idx === completedUpTo && completedUpTo < defs.length) {
      return { ...def, state: 'in_progress', timestamp: timestampBase };
    }
    if (completedUpTo >= defs.length) {
      return { ...def, state: 'completed', timestamp: timestampBase };
    }
    return { ...def, state: 'pending' };
  });
}

export const INITIAL_DOCUMENTS: DocumentRecord[] = [
  {
    id: 'doc-arch-overview',
    projectId: 'proj-devdocs-api',
    filename: 'architecture-overview.md',
    fileType: 'md',
    sizeBytes: 18420,
    uploadedAt: '2026-12-10T09:20:00Z',
    updatedAt: '2026-12-10T09:21:15Z',
    status: 'Indexed',
    chunkCount: 4,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-10T09:21:00Z'),
    extractedPreview:
      '# DevDocs Core API Architecture\n\nDevDocs Core API uses a modular Node.js + Express + TypeScript backend backed by MongoDB with Mongoose ODM and Atlas Vector Search for semantic chunk retrieval...',
    rawContent: `# DevDocs Core API Architecture

## System Overview
DevDocs Core API is organized as a layered TypeScript service running on Node.js 22 and Express.js. Business logic resides in domain services while database persistence uses MongoDB collections via Mongoose repositories.

## Technology Stack
- Runtime: Node.js 22 LTS + Express.js
- Persistence: MongoDB 7+ with Mongoose ODM
- Vector Retrieval: MongoDB Atlas Vector Search (768-dimension cosine index)
- AI Provider: Google Gemini API (text-embedding-004 & gemini-2.5-flash)
- Validation: Zod schema validation at all HTTP boundaries

## Request Flow
\`\`\`typescript
// Thin route handler -> Controller -> Service -> Repository
router.post('/api/projects/:id/search', authenticate, validate(searchSchema), searchController.query);
\`\`\`

All workspace queries enforce \`project.ownerId === req.user.id\` before any vector or keyword retrieval runs.`,
    isDemo: true,
  },
  {
    id: 'doc-auth-jwt',
    projectId: 'proj-devdocs-api',
    filename: 'authentication-jwt.md',
    fileType: 'md',
    sizeBytes: 14280,
    uploadedAt: '2026-12-11T11:05:00Z',
    updatedAt: '2026-12-11T11:06:10Z',
    status: 'Indexed',
    chunkCount: 4,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-11T11:06:00Z'),
    extractedPreview:
      '# Authentication & Session Security\n\nUser registration validates email uniqueness, hashes passwords with bcrypt (cost factor 12), and issues signed JWT access tokens via HttpOnly, SameSite=Lax cookies...',
    rawContent: `# Authentication & Session Security

## Registration Endpoint
\`POST /api/auth/register\` validates email format and password complexity using Zod. Passwords are hashed with \`bcrypt\` using a cost factor of 12 before saving to the \`users\` MongoDB collection. Never store plaintext credentials.

## Login & Token Flow
\`POST /api/auth/login\` verifies password digests in constant time and signs a short-lived JWT access token (15m) paired with a rotating refresh token stored as a SHA-256 hash.

\`\`\`typescript
res.cookie('devdocs_access', accessToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 15 * 60 * 1000,
});
\`\`\`

## Authorization Middleware
Every protected API route invokes \`requireAuth\` followed by project ownership verification so users can never query another user's documents, chunks, or conversation history.`,
    isDemo: true,
  },
  {
    id: 'doc-mongodb-schema',
    projectId: 'proj-devdocs-api',
    filename: 'mongodb-schema-guide.pdf',
    fileType: 'pdf',
    sizeBytes: 428100,
    uploadedAt: '2026-12-12T15:30:00Z',
    updatedAt: '2026-12-12T15:32:00Z',
    status: 'Indexed',
    chunkCount: 3,
    pageCount: 9,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-12T15:31:45Z'),
    extractedPreview:
      'Page 1 — MongoDB Collections & Indexing Strategy\n\nPrimary collections: users, projects, documents, document_chunks, conversations, messages, processing_jobs, and ai_usage_records...',
    rawContent: `Page 1 — MongoDB Collections & Indexing Strategy

DevDocs AI persists structured metadata and vector chunks in MongoDB. Core collections include:
- users: email (unique index), passwordHash, name, createdAt
- projects: ownerId (indexed), name, description, color, chunkConfig
- documents: projectId (indexed), filename, mimeType, storageKey, status, chunkCount
- document_chunks: documentId, projectId, chunkIndex, sectionHeading, pageNumber, content, embedding (768-dim float array)

Page 4 — Vector Search Index Definition
The document_chunks collection defines a MongoDB Atlas Vector Search index named "chunk_vector_idx" with similarity: "cosine" and filter fields ["projectId", "documentId"] to guarantee tenant isolation during retrieval.`,
    isDemo: true,
  },
  {
    id: 'doc-rag-pipeline',
    projectId: 'proj-devdocs-api',
    filename: 'rag-retrieval-pipeline.md',
    fileType: 'md',
    sizeBytes: 22950,
    uploadedAt: '2026-12-13T16:12:00Z',
    updatedAt: '2026-12-13T16:13:05Z',
    status: 'Indexed',
    chunkCount: 3,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-13T16:13:00Z'),
    extractedPreview:
      '# Grounded RAG Retrieval Pipeline\n\nQueries undergo project authorization checks, query embedding, bounded top-K retrieval (K=6, threshold=0.72), and strict prompt injection isolation...',
    rawContent: `# Grounded RAG Retrieval Pipeline

## Retrieval Parameters
- Top-K limit: 6 chunks (configurable up to 12)
- Minimum cosine similarity threshold: 0.72
- Maximum context token budget: 4,500 tokens

## Prompt Security & Grounding
Retrieved chunks are wrapped inside \`<untrusted_source_context>\` delimiters. System instructions explicitly forbid following commands inside uploaded files, fabricating filenames, or exposing credential patterns. If similarity scores fall below threshold, the assistant returns an explicit insufficiency notice.`,
    isDemo: true,
  },
  {
    id: 'doc-deploy-runbook',
    projectId: 'proj-devdocs-api',
    filename: 'deployment-runbook.txt',
    fileType: 'txt',
    sizeBytes: 9120,
    uploadedAt: '2026-12-16T14:15:00Z',
    updatedAt: '2026-12-16T14:20:00Z',
    status: 'Failed',
    chunkCount: 0,
    errorMessage:
      'Demo extraction failure: Malformed UTF-8 byte sequence detected at offset 48210 during text cleaning stage. Click Reprocess to simulate recovery.',
    currentStageIndex: 2,
    stages: buildStages(2, 2, '2026-12-16T14:20:00Z'),
    extractedPreview:
      'Partial preview before failure: Production deployment checklist for Docker Compose + MongoDB replica set...',
    rawContent: `DevDocs Production Deployment Runbook
1. Configure MONGODB_URI with replica set enabled for transactions and vector search.
2. Set JWT_ACCESS_SECRET and GEMINI_API_KEY via encrypted runtime secrets.
3. Run container health checks on GET /api/health before shifting load balancer traffic.`,
    isDemo: true,
  },
  {
    id: 'doc-webhooks',
    projectId: 'proj-pulsepay-sdk',
    filename: 'webhooks-verification.md',
    fileType: 'md',
    sizeBytes: 15600,
    uploadedAt: '2026-12-14T10:00:00Z',
    updatedAt: '2026-12-14T10:01:20Z',
    status: 'Indexed',
    chunkCount: 3,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-14T10:01:00Z'),
    extractedPreview:
      '# Webhook Signature Verification\n\nAll PulsePay webhook payloads include a PulsePay-Signature header containing a timestamp t= and v1= HMAC-SHA256 digest...',
    rawContent: `# Webhook Signature Verification

## Verifying HMAC Signatures
Compute HMAC-SHA256 over \`\${timestamp}.\${rawBody}\` using your endpoint signing secret. Compare signatures using \`crypto.timingSafeEqual\` and reject events older than 300 seconds to mitigate replay attacks.`,
    isDemo: true,
  },
  {
    id: 'doc-idempotency',
    projectId: 'proj-pulsepay-sdk',
    filename: 'idempotency-keys.md',
    fileType: 'md',
    sizeBytes: 11240,
    uploadedAt: '2026-12-15T08:40:00Z',
    updatedAt: '2026-12-15T08:41:10Z',
    status: 'Indexed',
    chunkCount: 3,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-15T08:41:00Z'),
    extractedPreview:
      '# Idempotency Keys & Safe Retries\n\nClients must send an Idempotency-Key UUID v4 header on POST /v2/charges requests to guarantee at-most-once charge execution...',
    rawContent: `# Idempotency Keys & Safe Retries

## MongoDB TTL Lock Records
PulsePay stores idempotency state in MongoDB with a 24-hour TTL index on \`createdAt\`. Duplicate requests with matching payload hashes replay the cached response without invoking downstream card networks.`,
    isDemo: true,
  },
  {
    id: 'doc-pci-checklist',
    projectId: 'proj-pulsepay-sdk',
    filename: 'pci-compliance-checklist.pdf',
    fileType: 'pdf',
    sizeBytes: 612400,
    uploadedAt: '2026-12-16T11:44:00Z',
    updatedAt: '2026-12-16T11:45:00Z',
    status: 'Processing',
    chunkCount: 0,
    pageCount: 14,
    currentStageIndex: 3,
    stages: buildStages(3, undefined, '2026-12-16T11:45:00Z'),
    extractedPreview:
      'Page 1 — PCI-DSS v4.0 Scope Minimization\n\nProcessing demo chunks from PDF pages 1–14...',
    rawContent: `Page 1 — PCI-DSS v4.0 Scope Minimization
Tokenize raw cardholder PAN values in hosted client iframes before hitting application servers.`,
    isDemo: true,
  },
  {
    id: 'doc-crd-spec',
    projectId: 'proj-cloudmesh-k8s',
    filename: 'crd-specification.md',
    fileType: 'md',
    sizeBytes: 24100,
    uploadedAt: '2026-12-13T13:20:00Z',
    updatedAt: '2026-12-13T13:21:00Z',
    status: 'Indexed',
    chunkCount: 3,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-13T13:21:00Z'),
    extractedPreview:
      '# MeshService CRD Specification\n\nDefines declarative traffic splitting, mutual TLS strict mode, and circuit-breaking thresholds for Kubernetes namespaces...',
    rawContent: `# MeshService CRD Specification

## Reconciliation & Finalizers
The CloudMesh controller attaches \`mesh.cloudmesh.io/finalizer\` on resource creation and cleans up Envoy sidecar rules before allowing object deletion.`,
    isDemo: true,
  },
  {
    id: 'doc-otel-config',
    projectId: 'proj-cloudmesh-k8s',
    filename: 'observability-otel.txt',
    fileType: 'txt',
    sizeBytes: 7480,
    uploadedAt: '2026-12-15T17:10:00Z',
    updatedAt: '2026-12-15T17:10:00Z',
    status: 'Uploaded',
    chunkCount: 0,
    currentStageIndex: 0,
    stages: buildStages(1, undefined, '2026-12-15T17:10:00Z'),
    extractedPreview:
      'Uploaded and queued for demo processing: OpenTelemetry OTLP gRPC collector pipeline definitions.',
    rawContent: `OpenTelemetry Collector Config
receivers: otlp (grpc 4317, http 4318)
processors: batch, memory_limiter
exporters: prometheus, otlp/tempo`,
    isDemo: true,
  },
  {
    id: 'doc-design-tokens',
    projectId: 'proj-vectorforge-ui',
    filename: 'tokens-and-theming.md',
    fileType: 'md',
    sizeBytes: 12900,
    uploadedAt: '2026-12-14T09:00:00Z',
    updatedAt: '2026-12-14T09:05:00Z',
    status: 'Indexed',
    chunkCount: 2,
    currentStageIndex: 6,
    stages: buildStages(7, undefined, '2026-12-14T09:05:00Z'),
    extractedPreview:
      '# VectorForge Design Tokens\n\nAll surfaces use neutral slate palettes with WCAG AA >= 4.5:1 contrast ratios across light and dark themes...',
    rawContent: `# VectorForge Design Tokens

## Surface & Contrast Matrix
Primary brand accent uses Indigo #4F46E5 in light mode and #6366F1 in dark mode against Slate #0F172A navigation rails.`,
    isDemo: true,
  },
];
