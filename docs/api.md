# REST API Reference

All endpoints return consistent JSON envelopes:
- Success: `{ "data": ... }` (or HTTP `204 No Content` on deletes)
- Error: `{ "error": { "message": "...", "code": "...", "details"?: { ... } } }`

Protected endpoints require either `devdocs_access` + `devdocs_csrf` cookies (`X-CSRF-Token` header on mutations) or `Authorization: Bearer <token>`.

## Health
- `GET /api/health` — Returns MongoDB status, active vector mode, AI provider, embedding model/dimension, and uptime.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register new user (`name`, `email`, `password`). Sets `HttpOnly` auth cookies + CSRF cookie.
- `POST /api/auth/login` — Authenticate existing user and rotate session cookies.
- `POST /api/auth/refresh` — Rotate refresh token cookie and issue a fresh access token.
- `POST /api/auth/logout` — Revoke refresh token hash and clear auth cookies.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `PATCH /api/auth/me` — Update `name`, `title`, or `company`.

## Projects (`/api/projects`)
- `GET /api/projects` — List projects owned by current user (`search`, `status`, `sortBy`).
- `POST /api/projects` — Create project with chunk size & overlap defaults.
- `GET /api/projects/:id` — Retrieve project summary with aggregated document and chunk counts.
- `PATCH /api/projects/:id` — Update project metadata or chunking settings.
- `DELETE /api/projects/:id` — Delete project and cascade remove stored files, documents, chunks, jobs, and conversations.

## Documents (`/api/documents` & `/api/projects/:id/documents`)
- `GET /api/documents` — List user documents across projects (`projectId`, `search`, `fileType`, `status`, `sortBy`, `sortOrder`).
- `GET /api/projects/:id/documents` — List documents scoped to a project.
- `POST /api/projects/:id/documents` — Multipart upload (`field: file`, max 15 MB, `.pdf`/`.md`/`.txt`). Returns `202 Accepted` with `document` and `jobId`.
- `GET /api/documents/:id` — Fetch document metadata, 7-stage status array, raw content preview, and ordered chunks.
- `GET /api/documents/:id/status` — Poll current processing stage and latest job status.
- `POST /api/documents/:id/reprocess` — Reset stages and enqueue re-indexing job.
- `DELETE /api/documents/:id` — Delete document, storage object, chunks, and processing jobs.

## Conversations & RAG Assistant
- `GET /api/conversations` — List conversations (`projectId`, `search`, `sortBy`).
- `GET /api/projects/:id/conversations` — List project conversations.
- `POST /api/projects/:id/conversations` — Create conversation thread.
- `GET /api/conversations/:id` — Fetch conversation and ordered messages with grounded citations.
- `PATCH /api/conversations/:id` — Rename conversation.
- `DELETE /api/conversations/:id` — Delete conversation and messages.
- `DELETE /api/conversations/:id/messages` — Clear messages in conversation.
- `GET /api/conversations/:id/messages` — List messages.
- `POST /api/conversations/:id/messages` — Ask follow-up question in thread (`question`, `documentIdFilter`).
- `POST /api/assistant/ask` — Ask question with optional `conversationId` (creates thread if omitted).

## Search (`/api/search` & `/api/projects/:id/search`)
- `POST /api/search` — Search across all user projects (`query`, `projectId`, `fileType`, `mode: hybrid|vector|keyword`).
- `POST /api/projects/:id/search` — Search within a single project.

## GitHub Ingestion (`/api/github` & `/api/projects/:id/github`)
- `GET /api/github` — List connected repositories.
- `GET /api/projects/:id/github` — List repositories for project.
- `POST /api/projects/:id/github` — Connect repository URL (`repoUrl`, `branch`, `visibility`).
- `POST /api/projects/:id/github/sync` — Fetch repository tree, exclude ignored/secret files, and queue eligible docs.
- `DELETE /api/github/:repoId` — Remove repository binding.

## Dashboard & Settings
- `GET /api/dashboard/metrics` — Summary cards, 7-day time series, project activity, conversation activity, and dynamic checklist.
- `GET /api/dashboard/activity` — Audit timeline (`?projectId=`).
- `GET /api/settings` / `PATCH /api/settings` — Read and persist user theme, assistant, notification, and privacy preferences.
