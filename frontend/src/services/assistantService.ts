import { mockRepository } from '../mock/repository';
import type { ChatMessage, Citation, DocumentChunk, DocumentRecord } from '../types';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';
import { conversationService } from './conversationService';

export interface AskQuestionInput {
  projectId: string;
  conversationId?: string;
  question: string;
  documentIdFilter?: string;
  simulateError?: boolean;
}

export interface AskQuestionResult {
  conversationId: string;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'a', 'an', 'and', 'or', 'to', 'how', 'does', 'do',
  'what', 'where', 'which', 'this', 'that', 'for', 'with', 'are', 'be', 'from', 'by',
  'on', 'it', 'explain', 'about', 'can', 'you', 'me', 'our', 'work', 'works',
]);

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_/-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

interface ScoredChunk {
  chunk: DocumentChunk;
  doc: DocumentRecord;
  score: number;
}

function rankChunksForQuestion(
  projectId: string,
  question: string,
  documentIdFilter?: string
): ScoredChunk[] {
  const state = mockRepository.getState();
  const indexedDocs = state.documents.filter(
    (d) =>
      d.projectId === projectId &&
      d.status === 'Indexed' &&
      (!documentIdFilter || documentIdFilter === 'all' || d.id === documentIdFilter)
  );
  const docMap = new Map(indexedDocs.map((d) => [d.id, d]));

  const projectChunks = state.chunks.filter((c) => docMap.has(c.documentId));
  const keywords = extractKeywords(question);
  const qLower = question.toLowerCase();

  const scored: ScoredChunk[] = [];
  for (const chunk of projectChunks) {
    const doc = docMap.get(chunk.documentId);
    if (!doc) continue;

    const haystack = `${doc.filename} ${chunk.sectionHeading} ${chunk.content}`.toLowerCase();
    let matches = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) {
        matches += haystack.includes(` ${kw} `) ? 2 : 1.3;
      }
      if (chunk.sectionHeading.toLowerCase().includes(kw)) {
        matches += 1.2;
      }
    }

    if (qLower.includes('summar') || qLower.includes('overview') || qLower.includes('missing')) {
      matches += 1;
    }

    if (matches > 0) {
      const normalized = Math.min(0.98, Number((0.68 + Math.min(matches, 8) * 0.036).toFixed(2)));
      scored.push({ chunk, doc, score: normalized });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.chunk.chunkIndex - b.chunk.chunkIndex);
  return scored;
}

function buildGroundedAnswer(
  projectId: string,
  question: string,
  ranked: ScoredChunk[],
  documentIdFilter?: string
): { content: string; citations: Citation[]; followUps: string[] } {
  const state = mockRepository.getState();
  const project = state.projects.find((p) => p.id === projectId);
  const projectDocs = state.documents.filter(
    (d) =>
      d.projectId === projectId &&
      d.status === 'Indexed' &&
      (!documentIdFilter || documentIdFilter === 'all' || d.id === documentIdFilter)
  );
  const qLower = question.toLowerCase();

  if (projectDocs.length === 0) {
    return {
      content: `There are currently **no indexed documents** available in **${project?.name ?? 'this project'}**.\n\nUpload or reprocess a document first so I can extract chunks and cite real sources.`,
      citations: [],
      followUps: ['Upload a Markdown or text file', 'Check document processing status'],
    };
  }

  if (qLower.includes('missing') || qLower.includes('gap')) {
    const failedOrPending = state.documents.filter(
      (d) => d.projectId === projectId && d.status !== 'Indexed'
    );
    const topChunks = ranked.slice(0, 2);
    const citations: Citation[] = topChunks.map(({ chunk, doc, score }, i) => ({
      id: `cit-gen-${Date.now()}-${i}`,
      documentId: doc.id,
      chunkId: chunk.id,
      projectId,
      filename: doc.filename,
      sectionOrPage: chunk.pageNumber
        ? `Page ${chunk.pageNumber} — ${chunk.sectionHeading}`
        : chunk.sectionHeading,
      excerpt: chunk.content,
      relevanceScore: score,
      matchType: 'keyword-demo',
    }));

    const pendingNote =
      failedOrPending.length > 0
        ? `\n\n### Unindexed or Failed Files in Project\n${failedOrPending
            .map((d) => `- \`${d.filename}\` (Status: **${d.status}**${d.errorMessage ? ` — ${d.errorMessage}` : ''})`)
            .join('\n')}`
        : '';

    return {
      content: `Based on the currently indexed documentation in **${project?.name ?? 'this project'}** *(Phase 1 demo analysis)*:\n\n- Covered topics currently include: ${projectDocs.map((d) => `\`${d.filename}\``).join(', ')}.\n- Topics **not yet documented** in the indexed chunks include live API rate-limit numeric thresholds and disaster-recovery runbooks.${pendingNote}`,
      citations,
      followUps: ['Summarize this documentation.', 'Explain this project architecture.'],
    };
  }

  if (qLower.includes('summar') || qLower.includes('overview')) {
    const docFirstChunks: ScoredChunk[] = [];
    const seenDocs = new Set<string>();
    for (const item of ranked) {
      if (!seenDocs.has(item.doc.id)) {
        seenDocs.add(item.doc.id);
        docFirstChunks.push(item);
      }
      if (docFirstChunks.length >= 4) break;
    }

    const citations: Citation[] = docFirstChunks.map(({ chunk, doc, score }, i) => ({
      id: `cit-gen-${Date.now()}-${i}`,
      documentId: doc.id,
      chunkId: chunk.id,
      projectId,
      filename: doc.filename,
      sectionOrPage: chunk.pageNumber
        ? `Page ${chunk.pageNumber} — ${chunk.sectionHeading}`
        : chunk.sectionHeading,
      excerpt: chunk.content,
      relevanceScore: score,
      matchType: 'keyword-demo',
    }));

    const bullets = docFirstChunks
      .map(({ doc, chunk }) => `- **${doc.filename}** (*${chunk.sectionHeading}*): ${chunk.content}`)
      .join('\n');

    return {
      content: `Here is a grounded summary of **${project?.name ?? 'this project'}** based on ${docFirstChunks.length} indexed source sections *(Phase 1 demo response)*:\n\n${bullets}`,
      citations,
      followUps: ['Explain this project architecture.', 'What is missing from this implementation guide?'],
    };
  }

  if (ranked.length === 0) {
    return {
      content: `I searched the ${projectDocs.length} indexed demo document(s) in **${project?.name ?? 'this project'}**, and the available documentation does **not contain enough information** to answer:\n\n> "${question}"\n\nTry asking about topics covered in: ${projectDocs.map((d) => `\`${d.filename}\``).join(', ')}.`,
      citations: [],
      followUps: ['Summarize this documentation.', 'Explain this project architecture.'],
    };
  }

  const top = ranked.slice(0, 3);
  const citations: Citation[] = top.map(({ chunk, doc, score }, idx) => ({
    id: `cit-gen-${Date.now()}-${idx}`,
    documentId: doc.id,
    chunkId: chunk.id,
    projectId,
    filename: doc.filename,
    sectionOrPage: chunk.pageNumber
      ? `Page ${chunk.pageNumber} — ${chunk.sectionHeading}`
      : chunk.sectionHeading,
    excerpt: chunk.content,
    relevanceScore: score,
    matchType: 'keyword-demo',
  }));

  const findings = top
    .map(
      ({ chunk, doc }, idx) =>
        `### ${idx + 1}. ${chunk.sectionHeading} (\`${doc.filename}\`)\n${chunk.content}`
    )
    .join('\n\n');

  const codeMatch = top.find(({ doc }) => doc.rawContent.includes('```'))?.doc.rawContent.match(/```[\s\S]*?```/)?.[0];
  const codeSection = codeMatch ? `\n\n### Referenced Implementation Snippet\n${codeMatch}` : '';

  return {
    content: `Based on the indexed documentation in **${project?.name ?? 'this project'}** *(Phase 1 demo retrieval)*:\n\n${findings}${codeSection}`,
    citations,
    followUps: [
      'Summarize this documentation.',
      'What is missing from this implementation guide?',
      'Explain the database schema.',
    ],
  };
}

export const assistantService = {
  async askQuestion(input: AskQuestionInput): Promise<AskQuestionResult> {
    const trimmedQuestion = input.question.trim();
    if (!trimmedQuestion) {
      throw new ApiClientError({
        message: 'Please enter a question before submitting.',
        code: 'EMPTY_QUESTION',
        status: 400,
      });
    }

    if (!API_CONFIG.useMockServices) {
      return apiClient.post<AskQuestionResult>('/assistant/ask', {
        projectId: input.projectId,
        conversationId: input.conversationId,
        question: trimmedQuestion,
        documentIdFilter: input.documentIdFilter,
      });
    }

    let conversationId = input.conversationId;
    if (!conversationId) {
      const convTitle =
        trimmedQuestion.length > 64 ? `${trimmedQuestion.slice(0, 61)}...` : trimmedQuestion;
      const created = await conversationService.create(input.projectId, convTitle);
      conversationId = created.id;
    }

    const userMessage: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      conversationId,
      role: 'user',
      content: trimmedQuestion,
      createdAt: new Date().toISOString(),
      citations: [],
      status: 'complete',
    };

    mockRepository.update((draft) => {
      draft.messages.push(userMessage);
      const conv = draft.conversations.find((c) => c.id === conversationId);
      if (conv) {
        conv.updatedAt = userMessage.createdAt;
        if (conv.title === 'New Assistant Conversation') {
          conv.title =
            trimmedQuestion.length > 64 ? `${trimmedQuestion.slice(0, 61)}...` : trimmedQuestion;
        }
      }
    });

    await simulateMockLatency(340);

    if (input.simulateError) {
      const errorMsg: ChatMessage = {
        id: `msg-a-err-${Date.now()}`,
        conversationId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        citations: [],
        status: 'error',
        errorMessage: 'Simulated demo assistant timeout. Click Retry to re-run local mock retrieval.',
        modelLabel: 'Phase 1 Demo Assistant',
      };
      mockRepository.update((draft) => {
        draft.messages.push(errorMsg);
      });
      return { conversationId, userMessage, assistantMessage: errorMsg };
    }

    const ranked = rankChunksForQuestion(
      input.projectId,
      trimmedQuestion,
      input.documentIdFilter
    );
    const { content, citations, followUps } = buildGroundedAnswer(
      input.projectId,
      trimmedQuestion,
      ranked,
      input.documentIdFilter
    );

    const assistantTime = new Date().toISOString();
    const assistantMessage: ChatMessage = {
      id: `msg-a-${Date.now()}`,
      conversationId,
      role: 'assistant',
      content,
      createdAt: assistantTime,
      citations,
      followUpSuggestions: followUps,
      status: 'complete',
      modelLabel: 'Phase 1 Demo Assistant (Mock Grounding)',
    };

    mockRepository.update((draft) => {
      draft.messages.push(assistantMessage);
      const conv = draft.conversations.find((c) => c.id === conversationId);
      if (conv) {
        conv.updatedAt = assistantTime;
      }
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId: input.projectId,
        conversationId,
        type: 'ai_query',
        title: `Demo AI query in ${draft.projects.find((p) => p.id === input.projectId)?.name ?? 'project'}`,
        description: `Answered "${trimmedQuestion.slice(0, 72)}" with ${citations.length} cited source(s).`,
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: assistantTime,
        status: 'success',
      });
    });

    return { conversationId, userMessage, assistantMessage };
  },

  async regenerateResponse(
    conversationId: string,
    projectId: string,
    documentIdFilter?: string
  ): Promise<ChatMessage> {
    if (!API_CONFIG.useMockServices) {
      const res = await apiClient.post<AskQuestionResult>(
        `/conversations/${encodeURIComponent(conversationId)}/regenerate`,
        {
          documentIdFilter,
        }
      );
      return res.assistantMessage;
    }

    await simulateMockLatency(280);
    const state = mockRepository.getState();
    const convMessages = state.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const lastUserMessage = [...convMessages].reverse().find((m) => m.role === 'user');
    if (!lastUserMessage) {
      throw new ApiClientError({
        message: 'No user prompt found to regenerate.',
        code: 'NO_PROMPT',
        status: 400,
      });
    }

    const ranked = rankChunksForQuestion(projectId, lastUserMessage.content, documentIdFilter);
    const { content, citations, followUps } = buildGroundedAnswer(
      projectId,
      lastUserMessage.content,
      ranked,
      documentIdFilter
    );

    const updatedAssistant: ChatMessage = {
      id: `msg-a-${Date.now()}`,
      conversationId,
      role: 'assistant',
      content: `${content}\n\n*(Regenerated using local Phase 1 demo retrieval)*`,
      createdAt: new Date().toISOString(),
      citations,
      followUpSuggestions: followUps,
      status: 'complete',
      modelLabel: 'Phase 1 Demo Assistant (Regenerated)',
    };

    mockRepository.update((draft) => {
      const lastUserIdx = draft.messages.findIndex((m) => m.id === lastUserMessage.id);
      if (lastUserIdx !== -1) {
        draft.messages = draft.messages.filter(
          (m) => m.conversationId !== conversationId || m.createdAt <= lastUserMessage.createdAt
        );
      }
      draft.messages.push(updatedAssistant);
      const conv = draft.conversations.find((c) => c.id === conversationId);
      if (conv) conv.updatedAt = updatedAssistant.createdAt;
    });

    return updatedAssistant;
  },
};
