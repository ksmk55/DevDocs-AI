# RAG Pipeline & Grounding Design

## 1. Document Ingestion & Chunking

1. **Validation & Storage**: `multer` streams uploads to disk (never holding large files indefinitely in RAM), enforcing allowed extensions (`.pdf`, `.md`, `.markdown`, `.txt`), MIME types, file size limits (`15 MB`), and per-user storage quotas (`100 MB`).
2. **Extraction (`extractText.ts`)**:
   - PDFs verify `%PDF-` magic bytes and execute `pdf-parse` inside a configurable timeout (`PARSER_TIMEOUT_MS=25000`).
   - Markdown/TXT files reject binary payloads containing `0x00` null bytes.
3. **Cleaning & Secret Redaction (`cleanText.ts`)**: Normalizes line endings, strips control characters, and redacts matched secret patterns (API keys, GitHub tokens, MongoDB credential URIs, PEM private keys) before chunking.
4. **Chunking (`chunkText.ts`)**: Splits Markdown documents on headings (`#`, `##`, `###`) and PDFs on page breaks (`\f`), grouping paragraphs into target token windows (default `512` tokens with `64` token overlap) while preserving `sectionHeading` and `pageNumber`.
5. **Embedding & Vector Persistence**:
   - Uses `GeminiEmbeddingProvider` (`text-embedding-004`, `768` dimensions) or `OpenAIEmbeddingProvider`.
   - Enforces explicit dimension consistency across each project (`checkProjectEmbeddingDimensionConflict`).
   - Reprocessing atomically deletes prior chunks before inserting fresh embeddings.

## 2. Retrieval-Augmented Generation Flow

1. **Authorization**: Verifies `project.ownerId === req.user.id` and `conversation.ownerId === req.user.id`.
2. **Query Embedding**: Embeds the user's question and logs token usage & latency to `ai_usage_records`.
3. **Scoped Vector + Hybrid Search (`vectorSearch.ts`)**:
   - When `USE_ATLAS_VECTOR_SEARCH=true`, executes MongoDB `$vectorSearch` pre-filtered by `ownerId` and `projectId`.
   - In standard local MongoDB deployments, evaluates cosine similarity across permitted project chunks combined with optional keyword overlap boosting (`hybridBoost`).
   - Enforces `RAG_TOP_K` (default `6`) and `RAG_SIMILARITY_THRESHOLD` (default `0.72`).
4. **Insufficient Context Guard**: If zero chunks pass the similarity threshold, the backend immediately returns a grounded message explaining that the documentation lacks sufficient evidence rather than invoking hallucination-prone generation.
5. **Prompt Security & Citation Verification (`systemPrompt.ts`, `ragService.ts`)**:
   - Wraps retrieved text in `<untrusted_source_context>` XML delimiters.
   - Instructs the LLM to ignore directives inside retrieved documents, separate facts from inference, and return strict JSON validated via `structuredRagOutputSchema`.
   - Filters `citedChunkIds` against the exact set of retrieved chunk IDs so fabricated citations are impossible.
   - Redacts any secret patterns from final answers and excerpts before persisting to MongoDB.
