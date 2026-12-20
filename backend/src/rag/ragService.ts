import { getAIChatProvider } from '../ai/aiProvider.js';
import { env, getActiveEmbeddingConfig } from '../config/env.js';
import { getEmbeddingProvider } from '../embeddings/embeddingProvider.js';
import { AIUsageRecordModel } from '../models/AIUsageRecord.js';
import { ConversationModel } from '../models/Conversation.js';
import { MessageModel } from '../models/Message.js';
import { activityRepository } from '../repositories/activityRepository.js';
import { conversationRepository } from '../repositories/conversationRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { projectRepository } from '../repositories/projectRepository.js';
import type { CitationDto } from '../types/index.js';
import { AppError, BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import { redactSecrets } from '../utils/secrets.js';
import { RAG_SYSTEM_INSTRUCTION } from './systemPrompt.js';
import {
  isOverviewOrSummaryQuery,
  retrieveOverviewChunks,
  searchPermittedChunks,
  type RetrievedChunk,
} from './vectorSearch.js';

export interface AskRagInput {
  ownerId: string;
  actorName: string;
  projectId: string;
  conversationId?: string;
  question: string;
  documentIdFilter?: string;
}

function buildBoundedContext(chunks: RetrievedChunk[], maxTokens: number): {
  contextXml: string;
  includedChunks: RetrievedChunk[];
} {
  const included: RetrievedChunk[] = [];
  let tokenBudget = 0;

  for (const chunk of chunks) {
    if (included.length > 0 && tokenBudget + chunk.tokenCount > maxTokens) {
      break;
    }
    included.push(chunk);
    tokenBudget += chunk.tokenCount;
  }

  const blocks = included.map((c) => {
    const location = c.pageNumber
      ? `Page ${c.pageNumber} — ${c.sectionHeading}`
      : c.sectionHeading;
    return `<source chunkId="${c.chunkId}" filename="${c.filename}" location="${location}" score="${c.similarityScore}">\n${c.content}\n</source>`;
  });

  return {
    contextXml: `<untrusted_source_context>\n${blocks.join('\n\n')}\n</untrusted_source_context>`,
    includedChunks: included,
  };
}

function buildVerifiedCitations(
  citedChunkIds: string[],
  includedChunks: RetrievedChunk[]
): CitationDto[] {
  const chunkMap = new Map(includedChunks.map((c) => [c.chunkId, c]));
  const selectedIds =
    citedChunkIds.length > 0
      ? citedChunkIds.filter((id) => chunkMap.has(id))
      : includedChunks.slice(0, 3).map((c) => c.chunkId);

  const uniqueIds = [...new Set(selectedIds)];
  const citations: CitationDto[] = [];
  uniqueIds.forEach((id, idx) => {
    const chunk = chunkMap.get(id);
    if (!chunk) return;
    citations.push({
      id: `cit-${Date.now()}-${idx}`,
      documentId: chunk.documentId,
      chunkId: chunk.chunkId,
      projectId: chunk.projectId,
      filename: chunk.filename,
      sectionOrPage: chunk.pageNumber
        ? `Page ${chunk.pageNumber} — ${chunk.sectionHeading}`
        : chunk.sectionHeading,
      excerpt: redactSecrets(chunk.content),
      relevanceScore: Math.min(0.99, Number(chunk.similarityScore.toFixed(2))),
      matchType: 'semantic-phase2',
    });
  });
  return citations;
}

async function executeRetrievalAndGeneration(params: {
  ownerId: string;
  actorName: string;
  projectName: string;
  projectId: string;
  conversationId: string;
  question: string;
  documentIdFilter?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  const lastPriorUser = [...params.history].reverse().find((h) => h.role === 'user')?.content;
  const wordCount = params.question.trim().split(/\s+/).length;
  const isOverviewQuery = isOverviewOrSummaryQuery(params.question);
  const looksFollowUp =
    Boolean(lastPriorUser) &&
    !isOverviewQuery &&
    wordCount <= 12 &&
    /\b(it|its|they|their|them|that|those|above|previous|elaborate|more details)\b/i.test(
      params.question
    );
  const retrievalQuery =
    looksFollowUp && lastPriorUser
      ? `${lastPriorUser.slice(0, 180)} — ${params.question}`
      : params.question;

  const embeddingProvider = getEmbeddingProvider();
  let embedResult;
  try {
    embedResult = await embeddingProvider.embedTexts([retrievalQuery]);
    await AIUsageRecordModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      provider: embedResult.provider,
      model: embedResult.model,
      operation: 'embedding',
      promptTokens: embedResult.totalTokens,
      totalTokens: embedResult.totalTokens,
      latencyMs: embedResult.latencyMs,
      status: 'success',
    });
  } catch (err) {
    await MessageModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      role: 'assistant',
      content: '',
      citations: [],
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Embedding provider failed.',
    });
    await conversationRepository.syncConversationStats(params.conversationId);
    if (err instanceof AppError) {
      throw new AppError(err.message, err.statusCode, err.code, {
        ...err.details,
        conversationId: params.conversationId,
      });
    }
    throw err;
  }

  let retrieved = await searchPermittedChunks({
    ownerId: params.ownerId,
    projectId: params.projectId,
    documentId: params.documentIdFilter,
    queryText: retrievalQuery,
    queryEmbedding: embedResult.vectors[0],
    topK: env.RAG_TOP_K,
    minScore: env.RAG_SIMILARITY_THRESHOLD,
    hybridBoost: true,
  });

  if (retrieved.length < 3 && isOverviewQuery) {
    const overviewChunks = await retrieveOverviewChunks({
      ownerId: params.ownerId,
      projectId: params.projectId,
      documentId: params.documentIdFilter,
      queryEmbedding: embedResult.vectors[0],
      limit: Math.max(env.RAG_TOP_K, 6),
    });
    const seen = new Set(retrieved.map((r) => r.chunkId));
    for (const chunk of overviewChunks) {
      if (!seen.has(chunk.chunkId)) {
        retrieved = [...retrieved, chunk];
        seen.add(chunk.chunkId);
      }
    }
    retrieved = retrieved.slice(0, Math.max(env.RAG_TOP_K, 6));
  }

  if (retrieved.length === 0) {
    const noEvidenceMsg = await MessageModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      role: 'assistant',
      content: `I searched the indexed documentation for **${params.projectName}**, and the retrieved sources do **not contain enough relevant information** (similarity threshold ${env.RAG_SIMILARITY_THRESHOLD}) to answer your question reliably.\n\nTry uploading additional documentation covering this topic or rephrasing your question with exact API or module names.`,
      citations: [],
      followUpSuggestions: [
        'Summarize this documentation.',
        'What is missing from this implementation guide?',
      ],
      status: 'complete',
      modelLabel: `${getAIChatProvider().modelName} (Grounded Fallback)`,
    });

    await conversationRepository.syncConversationStats(params.conversationId);
    return noEvidenceMsg;
  }

  const { contextXml, includedChunks } = buildBoundedContext(
    retrieved,
    env.RAG_MAX_CONTEXT_TOKENS
  );

  const chatProvider = getAIChatProvider();
  try {
    const prompt = `Project: ${params.projectName}\n\n${contextXml}\n\nDeveloper Question:\n${params.question}`;
    const generation = await chatProvider.generateAnswer({
      systemInstruction: RAG_SYSTEM_INSTRUCTION,
      userPrompt: prompt,
      history: params.history,
    });

    await AIUsageRecordModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      provider: generation.provider,
      model: generation.model,
      operation: 'chat',
      promptTokens: generation.promptTokens,
      completionTokens: generation.completionTokens,
      totalTokens: generation.totalTokens,
      latencyMs: generation.latencyMs,
      status: 'success',
    });

    const verifiedCitations = generation.output.insufficientEvidence
      ? []
      : buildVerifiedCitations(generation.output.citedChunkIds, includedChunks);

    const safeContent = redactSecrets(generation.output.answer);

    const assistantMessage = await MessageModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      role: 'assistant',
      content: safeContent,
      citations: verifiedCitations,
      followUpSuggestions: generation.output.followUpSuggestions,
      status: 'complete',
      modelLabel: `${generation.provider}:${generation.model}`,
    });

    await Promise.all([
      conversationRepository.syncConversationStats(params.conversationId),
      activityRepository.record({
        ownerId: params.ownerId,
        projectId: params.projectId,
        conversationId: params.conversationId,
        type: 'ai_query',
        title: `AI query in ${params.projectName}`,
        description: `Answered "${params.question.slice(0, 72)}" citing ${verifiedCitations.length} chunk(s).`,
        actorName: params.actorName,
        status: 'success',
      }),
    ]);

    return assistantMessage;
  } catch (err) {
    await AIUsageRecordModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      provider: chatProvider.providerName,
      model: chatProvider.modelName,
      operation: 'chat',
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Chat provider failure',
    }).catch(() => undefined);

    await MessageModel.create({
      ownerId: params.ownerId,
      projectId: params.projectId,
      conversationId: params.conversationId,
      role: 'assistant',
      content: '',
      citations: [],
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'AI provider error.',
      modelLabel: `${chatProvider.providerName}:${chatProvider.modelName}`,
    });
    await conversationRepository.syncConversationStats(params.conversationId);
    if (err instanceof AppError) {
      throw new AppError(err.message, err.statusCode, err.code, {
        ...err.details,
        conversationId: params.conversationId,
      });
    }
    throw err;
  }
}

export const ragService = {
  async askQuestion(input: AskRagInput) {
    const project = await projectRepository.findOwnedById(input.projectId, input.ownerId);
    if (!project) {
      throw new NotFoundError('Project not found or access denied.', 'PROJECT_NOT_FOUND');
    }

    const activeEmbed = getActiveEmbeddingConfig();
    const conflictDim = await documentRepository.checkProjectEmbeddingDimensionConflict(
      project._id.toString(),
      activeEmbed.dimension
    );
    if (conflictDim !== null) {
      throw new ConflictError(
        `Project chunks use ${conflictDim}-dim vectors while configured embedding model expects ${activeEmbed.dimension}-dim vectors. Reprocess project documents before querying.`,
        'EMBEDDING_DIMENSION_CONFLICT'
      );
    }

    let conversation = input.conversationId
      ? await conversationRepository.findOwnedById(input.conversationId, input.ownerId)
      : null;

    if (input.conversationId && !conversation) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    if (!conversation) {
      const title =
        input.question.length > 64 ? `${input.question.slice(0, 61)}...` : input.question;
      conversation = await ConversationModel.create({
        ownerId: input.ownerId,
        projectId: project._id,
        title,
      });
    }

    const recentMessages = await MessageModel.find({
      conversationId: conversation._id,
      ownerId: input.ownerId,
      status: 'complete',
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const history = [...recentMessages]
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    const userMessage = await MessageModel.create({
      ownerId: input.ownerId,
      projectId: project._id,
      conversationId: conversation._id,
      role: 'user',
      content: input.question,
      citations: [],
      status: 'complete',
    });

    const assistantMessage = await executeRetrievalAndGeneration({
      ownerId: input.ownerId,
      actorName: input.actorName,
      projectName: project.name,
      projectId: project._id.toString(),
      conversationId: conversation._id.toString(),
      question: input.question,
      documentIdFilter: input.documentIdFilter,
      history,
    });

    return { conversation, userMessage, assistantMessage };
  },

  async regenerateLastResponse(input: {
    ownerId: string;
    actorName: string;
    conversationId: string;
    documentIdFilter?: string;
  }) {
    const conversation = await conversationRepository.findOwnedById(
      input.conversationId,
      input.ownerId
    );
    if (!conversation) {
      throw new NotFoundError('Conversation not found.', 'CONVERSATION_NOT_FOUND');
    }

    const project = await projectRepository.findOwnedById(
      conversation.projectId.toString(),
      input.ownerId
    );
    if (!project) {
      throw new NotFoundError('Project not found.', 'PROJECT_NOT_FOUND');
    }

    const allMessages = await MessageModel.find({
      conversationId: conversation._id,
      ownerId: input.ownerId,
    }).sort({ createdAt: 1 });

    const lastUserMessage = [...allMessages].reverse().find((m) => m.role === 'user');
    if (!lastUserMessage) {
      throw new BadRequestError('No user message found to regenerate.', 'NO_PROMPT');
    }

    // Remove trailing assistant replies/errors created after the last user message
    await MessageModel.deleteMany({
      conversationId: conversation._id,
      ownerId: input.ownerId,
      createdAt: { $gt: lastUserMessage.createdAt },
    });

    const priorMessages = allMessages.filter(
      (m) => m.createdAt < lastUserMessage.createdAt && m.status === 'complete'
    );
    const history = priorMessages.slice(-6).map((m) => ({ role: m.role, content: m.content }));

    const assistantMessage = await executeRetrievalAndGeneration({
      ownerId: input.ownerId,
      actorName: input.actorName,
      projectName: project.name,
      projectId: project._id.toString(),
      conversationId: conversation._id.toString(),
      question: lastUserMessage.content,
      documentIdFilter: input.documentIdFilter,
      history,
    });

    return { conversation, userMessage: lastUserMessage, assistantMessage };
  },
};
