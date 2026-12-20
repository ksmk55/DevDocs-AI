import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { getEmbeddingProvider } from '../embeddings/embeddingProvider.js';
import { AIUsageRecordModel } from '../models/AIUsageRecord.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { DocumentModel } from '../models/Document.js';
import { ProjectModel } from '../models/Project.js';
import { searchPermittedChunks } from '../rag/vectorSearch.js';

export const searchService = {
  async search(params: {
    ownerId: string;
    query: string;
    projectId?: string;
    fileType?: 'all' | 'pdf' | 'md' | 'txt';
    mode?: 'hybrid' | 'vector' | 'keyword';
  }) {
    const projects = await ProjectModel.find({ ownerId: params.ownerId }).lean();
    const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));

    const terms = params.query
      .toLowerCase()
      .replace(/[^a-z0-9_/-]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);

    // Try semantic/hybrid vector search first when AI provider key is configured and mode !== 'keyword'
    const hasAiKey =
      (env.AI_PRIMARY_PROVIDER === 'gemini' && Boolean(env.GEMINI_API_KEY)) ||
      (env.AI_PRIMARY_PROVIDER === 'openai' && Boolean(env.OPENAI_API_KEY));

    if (params.mode !== 'keyword' && hasAiKey) {
      try {
        const embedder = getEmbeddingProvider();
        const embed = await embedder.embedTexts([params.query]);

        await AIUsageRecordModel.create({
          ownerId: params.ownerId,
          projectId:
            params.projectId && mongoose.isValidObjectId(params.projectId)
              ? params.projectId
              : undefined,
          provider: embed.provider,
          model: embed.model,
          operation: 'embedding',
          promptTokens: embed.totalTokens,
          totalTokens: embed.totalTokens,
          latencyMs: embed.latencyMs,
          status: 'success',
        }).catch(() => undefined);

        const hits = await searchPermittedChunks({
          ownerId: params.ownerId,
          projectId: params.projectId !== 'all' ? params.projectId : undefined,
          queryText: params.query,
          queryEmbedding: embed.vectors[0],
          topK: 15,
          minScore: 0.45,
          hybridBoost: params.mode === 'hybrid',
        });

        return hits
          .filter((h) => !params.fileType || params.fileType === 'all' || h.fileType === params.fileType)
          .map((h) => {
            const proj = projectMap.get(h.projectId);
            const lower = `${h.filename} ${h.sectionHeading} ${h.content}`.toLowerCase();
            return {
              id: `sr-${h.chunkId}`,
              documentId: h.documentId,
              chunkId: h.chunkId,
              projectId: h.projectId,
              projectName: proj?.name ?? 'Project',
              projectColor: proj?.color ?? '#4F46E5',
              filename: h.filename,
              fileType: h.fileType,
              sectionHeading: h.sectionHeading,
              pageNumber: h.pageNumber,
              excerpt: h.content,
              matchedTerms: terms.filter((t) => lower.includes(t)),
              relevanceScore: Number(h.similarityScore.toFixed(2)),
              matchLabel: params.mode === 'hybrid' ? 'Vector + Hybrid Search' : 'Semantic Vector Search',
            };
          });
      } catch {
        // Controlled fallback to MongoDB keyword search if vector query fails
      }
    }

    // MongoDB keyword search over indexed documents owned by the user
    const docQuery: Record<string, unknown> = {
      ownerId: new mongoose.Types.ObjectId(params.ownerId),
      status: 'Indexed',
    };
    if (params.projectId && params.projectId !== 'all') {
      if (!mongoose.isValidObjectId(params.projectId)) return [];
      docQuery.projectId = new mongoose.Types.ObjectId(params.projectId);
    }
    if (params.fileType && params.fileType !== 'all') {
      docQuery.fileType = params.fileType;
    }

    const docs = await DocumentModel.find(docQuery).select('_id projectId filename fileType').lean();
    if (docs.length === 0) return [];

    const docMap = new Map(docs.map((d) => [d._id.toString(), d]));
    const chunks = await DocumentChunkModel.find({
      ownerId: params.ownerId,
      documentId: { $in: docs.map((d) => d._id) },
    })
      .select('-embedding')
      .lean();

    const results = [];
    for (const chunk of chunks) {
      const doc = docMap.get(chunk.documentId.toString());
      if (!doc) continue;
      const proj = projectMap.get(doc.projectId.toString());
      const haystack = `${doc.filename} ${chunk.sectionHeading} ${chunk.content}`.toLowerCase();
      const matchedTerms = terms.filter((t) => haystack.includes(t));
      if (matchedTerms.length === 0) continue;

      const score = Math.min(
        0.97,
        Number((0.55 + (matchedTerms.length / Math.max(terms.length, 1)) * 0.35).toFixed(2))
      );
      results.push({
        id: `sr-${chunk._id.toString()}`,
        documentId: doc._id.toString(),
        chunkId: chunk._id.toString(),
        projectId: doc.projectId.toString(),
        projectName: proj?.name ?? 'Project',
        projectColor: proj?.color ?? '#4F46E5',
        filename: doc.filename,
        fileType: doc.fileType,
        sectionHeading: chunk.sectionHeading,
        pageNumber: chunk.pageNumber,
        excerpt: chunk.content,
        matchedTerms,
        relevanceScore: score,
        matchLabel: 'MongoDB Keyword Match',
      });
    }

    results.sort((a, b) => b.relevanceScore - a.relevanceScore);
    return results.slice(0, 20);
  },
};
