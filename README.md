# DEVDOCS-AI

DevDocs AI is a full-stack developer knowledge platform that enables engineering teams to upload technical documentation (PDF, Markdown, plain text) or sync documentation from GitHub repositories, process and index contents into MongoDB with dense vector embeddings, ask grounded technical questions via Retrieval-Augmented Generation (RAG), and inspect verified source citations.

---

## Key Features

- **Multi-Project Workspaces**: Isolate documentation, chunking parameters (`defaultChunkSize`, `defaultOverlap`), vector retrieval boundaries, and conversation history per project.
- **Asynchronous 7-Stage Document Pipeline**: Upload PDF, `.md`, and `.txt` files with size/MIME validation, local or S3-compatible storage, text extraction (`pdf-parse` with timeout protection), secret redaction, semantic section/page chunking, embedding generation, and persistent status polling (`Uploaded` -> `Processing` -> `Indexed` / `Failed`).
- **Grounded RAG AI Assistant**: Google Gemini primary provider (`gemini-2.5-flash` + `text-embedding-004`) with optional OpenAI provider abstraction, prompt-injection fencing (`<untrusted_source_context>`), Zod-validated structured JSON output, and strict citation verification so every source card points to a real retrieved chunk.
- **Hybrid & Semantic Document Search**: Query across permitted projects using vector similarity + keyword boost or MongoDB keyword fallback.
- **GitHub Repository Ingestion**: Sync public repositories (or private repositories via server-side `GITHUB_TOKEN`) while excluding `node_modules/`, `dist/`, `.git/`, binary assets, `.env*`, and key files.
- **Production Security Controls**: `bcrypt` password hashing (cost factor 12), JWT access + rotating refresh tokens inside `HttpOnly` cookies, double-submit CSRF token validation (`X-CSRF-Token`), `helmet` headers, CORS allowlist, per-route rate limiting, and strict tenant ownership enforcement (`ownerId === req.user.id`).
- **Developer SaaS UI**: Responsive React + TypeScript + Material UI interface with persistent light/dark themes, collapsible navigation rail, Recharts analytics, Markdown + syntax-highlighted code blocks, and a right-hand source preview drawer.

---

## Architecture Overview

- **Frontend** (`frontend/`): React 18, TypeScript (strict), Vite, Material UI v6, React Router v7, TanStack Query v5, React Hook Form, Zod, Axios (`apiClient`), Recharts, Lucide icons.
- **Backend** (`backend/`): Node.js 22, Express 4, TypeScript (strict), Mongoose ODM, MongoDB 7+, Multer, `pdf-parse`, Zod, JWT, `bcryptjs`, Google Gemini API (with OpenAI fallback interface).
- **Background Worker** (`backend/src/worker.ts`): MongoDB-backed persistent job queue (`ProcessingJobModel`) supporting both in-process execution (`RUN_IN_PROCESS_WORKER=true`) and dedicated worker container deployment.

See detailed guides in:
- [docs/architecture.md](docs/architecture.md)
- [docs/api.md](docs/api.md)
- [docs/rag.md](docs/rag.md)
- [docs/deployment.md](docs/deployment.md)

---

## Local Development Setup

### Prerequisites
- Node.js 22+
- MongoDB 7+ (local instance, Docker, or MongoDB Atlas)
- Google Gemini API key (`GEMINI_API_KEY`) for real embeddings and chat answers

### 1. Configure Environment
Copy `.env.example` to `.env` at the workspace root and fill in your secrets:

```bash
cp .env.example .env
```

Key environment variables:
- `MONGODB_URI`: MongoDB connection string (default `mongodb://localhost:27017/devdocs_ai`)
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Strong random 32+ character signing secrets
- `GEMINI_API_KEY`: Google Gemini API key (never committed or exposed to the browser)
- `VITE_USE_MOCK`: Set `false` to connect to the live Express/MongoDB backend (default outside Vitest), or `true` for standalone Phase 1 mock demo mode

### 2. Install Dependencies

```bash
npm --prefix frontend install
npm --prefix backend install
```

### 3. Seed Starter Account (Optional)

```bash
npm run seed
```

Creates demo credentials `alex.mercer@devdocs.dev` / `DemoUser123!` and a sample architecture project in MongoDB.

### 4. Run Backend & Frontend Locally

```bash
# Terminal 1: Backend API + in-process worker
npm run dev:backend

# Terminal 2: Frontend Vite dev server (proxies /api -> localhost:4000)
npm run dev:frontend
```

Open `http://localhost:5173`.

---

## Docker Compose Deployment

Run MongoDB, Backend API, Standalone Worker, and Nginx Frontend together:

```bash
docker compose up --build -d
```

- Frontend UI: `http://localhost:3000`
- Backend Health Check: `http://localhost:4000/api/health`
- MongoDB persistent volume: `devdocs_mongo_data`

---

## Testing & Verification

```bash
# Lint both workspaces
npm run lint

# Typecheck both workspaces
npm run typecheck

# Run frontend (Vitest + RTL) and backend (Vitest + Supertest + MongoMemoryServer) tests
npm run test

# Production builds
npm run build
```

---

## Security Considerations

- Passwords are never stored in plaintext (`bcryptjs` cost factor 12).
- Refresh tokens are stored as SHA-256 digests and rotated on every `/api/auth/refresh` call.
- Cookie-authenticated mutations require a matching `X-CSRF-Token` header against the `devdocs_csrf` cookie.
- Retrieved documentation excerpts are fenced inside `<untrusted_source_context>` delimiters and scanned for leaked API keys, tokens, and connection strings (`redactSecrets`) prior to storage and response delivery.
- Every project, document, chunk, search, and conversation query filters explicitly by `ownerId`.
