# Deployment Guide

## Components

1. **Frontend**: Static Vite React bundle served by Nginx (or Vercel / Cloudflare Pages / Netlify).
2. **Backend API**: Node.js 22 Express server (`node dist/server.js`).
3. **Background Worker**: Dedicated Node.js process (`node dist/worker.js`) polling MongoDB `processing_jobs` (can also run in-process via `RUN_IN_PROCESS_WORKER=true` for single-container setups).
4. **Database**: MongoDB 7+ (Self-hosted MongoDB replica set via Docker or MongoDB Atlas).

## Option A: Docker Compose (Recommended Self-Hosted)

1. Export production secrets (do not commit `.env`):
   ```bash
   export JWT_ACCESS_SECRET="your-random-64-char-secret"
   export JWT_REFRESH_SECRET="your-different-64-char-secret"
   export GEMINI_API_KEY="your-gemini-api-key"
   ```
2. Launch all 4 services (`mongodb`, `backend`, `worker`, `frontend`):
   ```bash
   docker compose up --build -d
   ```
3. Verify health:
   ```bash
   curl http://localhost:4000/api/health
   ```

## Option B: Managed Cloud Deployment

### MongoDB Atlas Vector Search Setup
When deploying against MongoDB Atlas (`USE_ATLAS_VECTOR_SEARCH=true`), create a Vector Search index named `chunk_vector_idx` on collection `documentchunks`:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    { "type": "filter", "path": "ownerId" },
    { "type": "filter", "path": "projectId" },
    { "type": "filter", "path": "documentId" }
  ]
}
```

### Environment Checklist for Production
- Set `NODE_ENV=production` and `COOKIE_SECURE=true` behind HTTPS/TLS.
- Configure `CORS_ORIGIN` to your exact frontend domain (comma-separated if multiple).
- Configure `STORAGE_DRIVER` and persistent volume/object storage for uploaded files.
- Ensure `RUN_IN_PROCESS_WORKER=false` on the API container when scaling a dedicated `worker` container.
