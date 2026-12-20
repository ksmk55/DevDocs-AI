# System Architecture — DevDocs AI

## High-Level Topology

```
Browser (React + MUI + TanStack Query)
   │  HTTPS / Cookie Auth + X-CSRF-Token
   ▼
Nginx / Vite Proxy (/api/*)
   │
   ▼
Express REST API (backend/src/app.ts)
   ├── Middleware: helmet, cors, cookieParser, rateLimiter, requireAuth, Zod validateRequest
   ├── Services & Repositories (ownerId-scoped access boundaries)
   ├── StorageAdapter (LocalDisk / S3 abstraction)
   ├── RagService -> EmbeddingProvider + VectorSearch + AIChatProvider (Gemini / OpenAI)
   └── MongoDB (Mongoose ODM)
          ├── users, projects, documents, document_chunks (768-dim vectors)
          ├── conversations, messages, processing_jobs
          └── github_repositories, ai_usage_records, activity_events, app_settings
   ▲
   │  Polls queued ProcessingJob documents
Background Worker (backend/src/worker.ts or in-process loop)
```

## Backend Layer Responsibilities

- `config/`: Environment parsing (`env.ts`) and MongoDB connection lifecycle (`database.ts`).
- `models/`: Mongoose schemas and compound/text indexes.
- `repositories/`: Ownership-scoped database operations and cascade deletions.
- `middleware/`: JWT cookie + bearer auth, CSRF validation, Multer upload checks, Zod request validation, rate limiting, centralized error handler.
- `document-processing/`: PDF/Markdown/TXT extractors, text cleaner + secret redactor, section/page-aware chunker.
- `embeddings/` & `ai/`: Provider-agnostic interfaces for Google Gemini (primary) and OpenAI (optional fallback).
- `rag/`: Prompt-injection-resistant system prompt, MongoDB Atlas `$vectorSearch` + local cosine similarity retrieval, grounded citation verification.
- `jobs/`: Persistent MongoDB queue (`ProcessingJobModel`) and 7-stage pipeline executor.
- `github/`: Safe repository tree fetching with strict ignore rules and size/count limits.

## MongoDB Collections & Indexing

- `users`: Unique index on `email`, tracks hashed refresh tokens and `storageUsedBytes`.
- `projects`: Compound index `{ ownerId: 1, recentActivityAt: -1 }`.
- `documents`: Compound indexes `{ projectId: 1, ownerId: 1, createdAt: -1 }` and `{ projectId: 1, contentHash: 1 }`.
- `document_chunks`: Compound index `{ projectId: 1, ownerId: 1, documentId: 1, chunkIndex: 1 }` and text index `{ sectionHeading: "text", content: "text" }`. Stores `embeddingModel` and `embeddingDimension` explicitly to prevent silent vector dimension drift.
- `processing_jobs`: Indexed `{ status: 1, createdAt: 1 }` for atomic `findOneAndUpdate` locking.
