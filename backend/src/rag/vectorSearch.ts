import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  projectId: string;
  filename: string;
  fileType: 'pdf' | 'md' | 'txt';
  sectionHeading: string;
  pageNumber?: number;
  content: string;
  tokenCount: number;
  similarityScore: number;
  matchType: 'semantic-phase2';
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function computeKeywordBoost(queryText: string, haystack: string): number {
  const terms = queryText
    .toLowerCase()
    .replace(/[^a-z0-9_/-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  if (terms.length === 0) return 0;
  const lower = haystack.toLowerCase();
  const hits = terms.filter((t) => lower.includes(t)).length;
  return (hits / terms.length) * 0.12;
}

export interface SearchChunksParams {
  ownerId: string;
  projectId?: string;
  documentId?: string;
  queryText: string;
  queryEmbedding: number[];
  topK?: number;
  minScore?: number;
  hybridBoost?: boolean;
}

export async function searchPermittedChunks(params: SearchChunksParams): Promise<RetrievedChunk[]> {
  const topK = params.topK ?? env.RAG_TOP_K;
  const minScore = params.minScore ?? env.RAG_SIMILARITY_THRESHOLD;
  const ownerObjectId = new mongoose.Types.ObjectId(params.ownerId);

  const matchFilter: Record<string, unknown> = {
    ownerId: ownerObjectId,
  };
  if (params.projectId && mongoose.isValidObjectId(params.projectId)) {
    matchFilter.projectId = new mongoose.Types.ObjectId(params.projectId);
  }
  if (params.documentId && params.documentId !== 'all' && mongoose.isValidObjectId(params.documentId)) {
    matchFilter.documentId = new mongoose.Types.ObjectId(params.documentId);
  }

  // Path 1: Native MongoDB Atlas $vectorSearch when configured
  if (env.USE_ATLAS_VECTOR_SEARCH) {
    const atlasResults = await DocumentChunkModel.aggregate<{
      _id: mongoose.Types.ObjectId;
      documentId: mongoose.Types.ObjectId;
      projectId: mongoose.Types.ObjectId;
      sectionHeading: string;
      pageNumber?: number;
      content: string;
      tokenCount: number;
      score: number;
    }>([
      {
        $vectorSearch: {
          index: env.MONGODB_VECTOR_INDEX,
          path: 'embedding',
          queryVector: params.queryEmbedding,
          numCandidates: Math.max(40, topK * 10),
          limit: topK,
          filter: matchFilter,
        },
      },
      {
        $project: {
          documentId: 1,
          projectId: 1,
          sectionHeading: 1,
          pageNumber: 1,
          content: 1,
          tokenCount: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);

    const docIds = [...new Set(atlasResults.map((r) => r.documentId))];
    const docs = await DocumentModel.find({ _id: { $in: docIds }, ownerId: ownerObjectId })
      .select('filename fileType status')
      .lean();
    const docMap = new Map(docs.map((d) => [d._id.toString(), d]));

    const mapped: RetrievedChunk[] = [];
    for (const r of atlasResults) {
      const doc = docMap.get(r.documentId.toString());
      if (!doc || doc.status !== 'Indexed') continue;
      const boost = params.hybridBoost
        ? computeKeywordBoost(params.queryText, `${doc.filename} ${r.sectionHeading} ${r.content}`)
        : 0;
      const finalScore = Math.min(0.99, Number((r.score + boost).toFixed(4)));
      if (finalScore < minScore) continue;

      mapped.push({
        chunkId: r._id.toString(),
        documentId: r.documentId.toString(),
        projectId: r.projectId.toString(),
        filename: doc.filename,
        fileType: doc.fileType,
        sectionHeading: r.sectionHeading,
        pageNumber: r.pageNumber,
        content: r.content,
        tokenCount: r.tokenCount,
        similarityScore: finalScore,
        matchType: 'semantic-phase2',
      });
    }
    return mapped
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, topK);
  }

  // Path 2: Standard MongoDB collection query + exact cosine similarity (and optional hybrid keyword boost)
  const indexedDocs = await DocumentModel.find({
    ownerId: ownerObjectId,
    ...(matchFilter.projectId ? { projectId: matchFilter.projectId } : {}),
    ...(matchFilter.documentId ? { _id: matchFilter.documentId } : {}),
    status: 'Indexed',
  })
    .select('_id filename fileType')
    .lean();

  if (indexedDocs.length === 0) {
    return [];
  }

  const docMap = new Map(indexedDocs.map((d) => [d._id.toString(), d]));
  const chunks = await DocumentChunkModel.find({
    ownerId: ownerObjectId,
    documentId: { $in: indexedDocs.map((d) => d._id) },
  }).lean();

  const scored: RetrievedChunk[] = [];
  for (const chunk of chunks) {
    const doc = docMap.get(chunk.documentId.toString());
    if (!doc) continue;

    const cosine = cosineSimilarity(params.queryEmbedding, chunk.embedding);
    const boost = params.hybridBoost
      ? computeKeywordBoost(
          params.queryText,
          `${doc.filename} ${chunk.sectionHeading} ${chunk.content}`
        )
      : 0;
    const score = Math.min(0.99, Number((cosine + boost).toFixed(4)));
    if (score < minScore) continue;

    scored.push({
      chunkId: chunk._id.toString(),
      documentId: chunk.documentId.toString(),
      projectId: chunk.projectId.toString(),
      filename: doc.filename,
      fileType: doc.fileType,
      sectionHeading: chunk.sectionHeading,
      pageNumber: chunk.pageNumber,
      content: chunk.content,
      tokenCount: chunk.tokenCount,
      similarityScore: score,
      matchType: 'semantic-phase2',
    });
  }

  scored.sort((a, b) => b.similarityScore - a.similarityScore);
  return scored.slice(0, topK);
}

const OVERVIEW_QUERY_PATTERN =
  /\b(summarize|summary|summarise|overview|tl;?dr|table of contents|topics covered|main topics|key takeaways|explain (this|the) (project|document|doc|documentation|guide|pdf|file)|what (is|does) (this|the) (project|document|doc|documentation|guide|pdf|file)|what is covered|what is missing|outline)\b/i;

export function isOverviewOrSummaryQuery(question: string): boolean {
  return OVERVIEW_QUERY_PATTERN.test(question.trim());
}

export async function retrieveOverviewChunks(params: {
  ownerId: string;
  projectId?: string;
  documentId?: string;
  queryEmbedding: number[];
  limit?: number;
}): Promise<RetrievedChunk[]> {
  const limit = Math.max(4, Math.min(10, params.limit ?? env.RAG_TOP_K));
  const ownerObjectId = new mongoose.Types.ObjectId(params.ownerId);

  const docFilter: Record<string, unknown> = {
    ownerId: ownerObjectId,
    status: 'Indexed',
  };
  if (params.projectId && mongoose.isValidObjectId(params.projectId)) {
    docFilter.projectId = new mongoose.Types.ObjectId(params.projectId);
  }
  if (params.documentId && params.documentId !== 'all' && mongoose.isValidObjectId(params.documentId)) {
    docFilter._id = new mongoose.Types.ObjectId(params.documentId);
  }

  const indexedDocs = await DocumentModel.find(docFilter).select('_id filename fileType').lean();
  if (indexedDocs.length === 0) {
    return [];
  }

  const chunks = await DocumentChunkModel.find({
    ownerId: ownerObjectId,
    documentId: { $in: indexedDocs.map((d) => d._id) },
  })
    .sort({ documentId: 1, chunkIndex: 1 })
    .lean();

  if (chunks.length === 0) {
    return [];
  }

  const docMap = new Map(indexedDocs.map((d) => [d._id.toString(), d]));
  const byDoc = new Map<string, typeof chunks>();
  for (const chunk of chunks) {
    const key = chunk.documentId.toString();
    const list = byDoc.get(key) ?? [];
    list.push(chunk);
    byDoc.set(key, list);
  }

  const selected: typeof chunks = [];
  const docLists = Array.from(byDoc.values());
  const perDocTarget = Math.max(1, Math.ceil(limit / docLists.length));

  for (const list of docLists) {
    if (list.length <= perDocTarget) {
      selected.push(...list);
    } else {
      const indices = new Set<number>([0]);
      for (let i = 1; i < perDocTarget; i += 1) {
        const pos = Math.min(list.length - 1, Math.round((i * (list.length - 1)) / Math.max(1, perDocTarget - 1)));
        indices.add(pos);
      }
      for (const idx of indices) {
        selected.push(list[idx]);
      }
    }
  }

  return selected.slice(0, limit).map((chunk) => {
    const doc = docMap.get(chunk.documentId.toString())!;
    const cosine = cosineSimilarity(params.queryEmbedding, chunk.embedding);
    return {
      chunkId: chunk._id.toString(),
      documentId: chunk.documentId.toString(),
      projectId: chunk.projectId.toString(),
      filename: doc.filename,
      fileType: doc.fileType,
      sectionHeading: chunk.sectionHeading,
      pageNumber: chunk.pageNumber,
      content: chunk.content,
      tokenCount: chunk.tokenCount,
      similarityScore: Math.max(0.5, Number(cosine.toFixed(4))),
      matchType: 'semantic-phase2' as const,
    };
  });
}
