import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { setChatProviderForTesting } from '../ai/aiProvider.js';
import { createApp } from '../app.js';
import { setEmbeddingProviderForTesting } from '../embeddings/embeddingProvider.js';
import { drainNextQueuedJob } from '../jobs/jobQueue.js';
import { ProviderError } from '../utils/errors.js';

const app = createApp();

function createDeterministicVector(text: string): number[] {
  const vec = new Array(768).fill(0);
  const lower = text.toLowerCase();
  if (lower.includes('jwt') || lower.includes('auth') || lower.includes('cookie')) vec[0] = 1;
  if (lower.includes('mongo') || lower.includes('database') || lower.includes('schema')) vec[1] = 1;
  if (lower.includes('webhook') || lower.includes('hmac')) vec[2] = 1;
  if (vec.every((v) => v === 0)) vec[10] = 1;
  return vec;
}

async function setupAuthedSession() {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name: 'RAG Tester',
    email: `rag-${Date.now()}-${Math.random()}@devdocs.dev`,
    password: 'StrongPassword123!',
  });
  const cookies = res.headers['set-cookie'] as unknown as string[];
  const csrfToken = cookies
    .find((c) => c.startsWith('devdocs_csrf='))!
    .split(';')[0]
    .split('=')[1];
  return { agent, csrfToken };
}

describe('Project CRUD, document pipeline, retrieval, citations, and error handling', () => {
  it('validates file uploads, processes documents via worker, and answers grounded RAG questions', async () => {
    setEmbeddingProviderForTesting({
      providerName: 'gemini',
      modelName: 'text-embedding-004',
      dimension: 768,
      async embedTexts(texts) {
        return {
          vectors: texts.map(createDeterministicVector),
          model: 'text-embedding-004',
          provider: 'gemini',
          dimension: 768,
          latencyMs: 5,
          totalTokens: 20,
        };
      },
    });

    const { agent, csrfToken } = await setupAuthedSession();

    const healthRes = await agent.get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.status).toBe('ok');
    expect(healthRes.body.data.aiProvider).toBeDefined();
    expect(typeof healthRes.body.data.embeddingDimension).toBe('number');

    const projRes = await agent
      .post('/api/projects')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Auth Service Docs',
        description: 'Backend JWT cookie authentication and MongoDB persistence.',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.id as string;

    // Reject unsupported extension
    const badUpload = await agent
      .post(`/api/projects/${projectId}/documents`)
      .set('x-csrf-token', csrfToken)
      .attach('file', Buffer.from('binary'), 'malware.exe');
    expect(badUpload.status).toBe(400);

    // Upload real Markdown document
    const mdPayload = `# JWT Authentication\n\nPOST /api/auth/login issues HttpOnly JWT cookies and checks bcrypt digests.`;
    const uploadRes = await agent
      .post(`/api/projects/${projectId}/documents`)
      .set('x-csrf-token', csrfToken)
      .attach('file', Buffer.from(mdPayload, 'utf8'), 'auth.md');
    expect(uploadRes.status).toBe(202);
    const documentId = uploadRes.body.data.document.id as string;

    // Run queued job through the 7-stage pipeline
    const processed = await drainNextQueuedJob();
    expect(processed).toBe(true);

    const docDetail = await agent.get(`/api/documents/${documentId}`);
    expect(docDetail.status).toBe(200);
    expect(docDetail.body.data.document.status).toBe('Indexed');
    expect(docDetail.body.data.document.stages).toHaveLength(7);
    expect(
      (docDetail.body.data.document.stages as Array<{ state: string }>).every(
        (s) => s.state === 'completed'
      )
    ).toBe(true);
    expect(docDetail.body.data.chunks.length).toBeGreaterThan(0);
    const chunkId = docDetail.body.data.chunks[0].id as string;

    // Download endpoint streams persisted raw file
    const downloadRes = await agent.get(`/api/documents/${documentId}/download`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-disposition']).toContain('auth.md');
    const downloadedText =
      typeof downloadRes.text === 'string' && downloadRes.text.length > 0
        ? downloadRes.text
        : Buffer.isBuffer(downloadRes.body)
        ? downloadRes.body.toString('utf8')
        : '';
    expect(downloadedText).toBe(mdPayload);

    // Mock grounded chat LLM returning exact chunkId + also a hallucinated ID (which must be filtered out!)
    setChatProviderForTesting({
      providerName: 'gemini',
      modelName: 'gemini-2.5-flash',
      async generateAnswer() {
        return {
          output: {
            answer: 'Authentication uses HttpOnly JWT cookies and bcrypt password hashing.',
            citedChunkIds: [chunkId, 'hallucinated-fake-chunk-id'],
            followUpSuggestions: ['How does token refresh work?'],
            insufficientEvidence: false,
          },
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          promptTokens: 100,
          completionTokens: 40,
          totalTokens: 140,
          latencyMs: 12,
        };
      },
    });

    const askRes = await agent
      .post('/api/assistant/ask')
      .set('x-csrf-token', csrfToken)
      .send({
        projectId,
        question: 'How does JWT authentication work?',
      });

    expect(askRes.status).toBe(201);
    const convId = askRes.body.data.conversationId as string;
    const assistantMsg = askRes.body.data.assistantMessage;
    expect(assistantMsg.content).toContain('HttpOnly JWT cookies');
    // Citation integrity: hallucinated ID must be stripped; real chunkId preserved!
    expect(assistantMsg.citations).toHaveLength(1);
    expect(assistantMsg.citations[0].documentId).toBe(documentId);
    expect(assistantMsg.citations[0].chunkId).toBe(chunkId);

    // Regenerate endpoint replaces last assistant response without duplicating the user prompt
    const regenRes = await agent
      .post(`/api/conversations/${convId}/regenerate`)
      .set('x-csrf-token', csrfToken)
      .send({});
    expect(regenRes.status).toBe(201);
    expect(regenRes.body.data.assistantMessage.content).toContain('HttpOnly JWT cookies');
    const convAfterRegen = await agent.get(`/api/conversations/${convId}`);
    expect(convAfterRegen.status).toBe(200);
    const userTurns = (convAfterRegen.body.data.messages as Array<{ role: string }>).filter(
      (m) => m.role === 'user'
    );
    expect(userTurns).toHaveLength(1);

    // Dashboard checklist persistence & notifications read tracking
    const checklistRes = await agent
      .patch('/api/dashboard/checklist/chk-step-2')
      .set('x-csrf-token', csrfToken);
    expect(checklistRes.status).toBe(200);
    expect(checklistRes.body.data.completedChecklistIds).toContain('chk-step-2');

    const notifBefore = await agent.get('/api/dashboard/notifications');
    expect(notifBefore.status).toBe(200);
    expect(notifBefore.body.data.length).toBeGreaterThan(0);
    expect(notifBefore.body.data.some((n: { read: boolean }) => n.read === false)).toBe(true);

    const markReadRes = await agent
      .post('/api/dashboard/notifications/read')
      .set('x-csrf-token', csrfToken);
    expect(markReadRes.status).toBe(200);

    const notifAfter = await agent.get('/api/dashboard/notifications');
    expect(notifAfter.status).toBe(200);
    expect(notifAfter.body.data.every((n: { read: boolean }) => n.read === true)).toBe(true);

    // Search endpoint returns indexed hit
    const searchRes = await agent
      .post(`/api/projects/${projectId}/search`)
      .set('x-csrf-token', csrfToken)
      .send({ query: 'JWT cookies', mode: 'hybrid' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data[0].documentId).toBe(documentId);

    // Broad summary/overview query falls back to evenly-sampled overview chunks with citations
    const summaryRes = await agent
      .post('/api/assistant/ask')
      .set('x-csrf-token', csrfToken)
      .send({
        projectId,
        question: 'can you summarize this document',
      });
    expect(summaryRes.status).toBe(201);
    expect(summaryRes.body.data.assistantMessage.citations).toHaveLength(1);
    expect(summaryRes.body.data.assistantMessage.citations[0].documentId).toBe(documentId);

    // Unrelated query gracefully falls back without calling hallucination
    const unrelatedRes = await agent
      .post('/api/assistant/ask')
      .set('x-csrf-token', csrfToken)
      .send({
        projectId,
        conversationId: askRes.body.data.conversationId,
        question: 'How does quantum billing work?',
      });
    expect(unrelatedRes.status).toBe(201);
    expect(unrelatedRes.body.data.assistantMessage.content).toMatch(/not contain enough relevant information/i);
    expect(unrelatedRes.body.data.assistantMessage.citations).toHaveLength(0);

    // Controlled error when AI provider fails
    setChatProviderForTesting({
      providerName: 'gemini',
      modelName: 'gemini-2.5-flash',
      async generateAnswer() {
        throw new ProviderError('Gemini rate limit reached', 429, 'AI_RATE_LIMITED');
      },
    });

    const providerFailRes = await agent
      .post('/api/assistant/ask')
      .set('x-csrf-token', csrfToken)
      .send({
        projectId,
        question: 'How does JWT authentication work?',
      });
    expect(providerFailRes.status).toBe(429);
    const failedConversationId = providerFailRes.body.error.details?.conversationId as string;
    expect(failedConversationId).toBeTruthy();

    // Retry failed turn via /regenerate after provider recovers
    setChatProviderForTesting({
      providerName: 'gemini',
      modelName: 'gemini-3.5-flash-lite',
      async generateAnswer() {
        return {
          output: {
            answer: 'Recovered JWT authentication explanation.',
            citedChunkIds: [chunkId],
            followUpSuggestions: [],
            insufficientEvidence: false,
          },
          provider: 'gemini',
          model: 'gemini-3.5-flash-lite',
          promptTokens: 80,
          completionTokens: 25,
          totalTokens: 105,
          latencyMs: 10,
        };
      },
    });

    const recoveredRes = await agent
      .post(`/api/conversations/${failedConversationId}/regenerate`)
      .set('x-csrf-token', csrfToken)
      .send({});
    expect(recoveredRes.status).toBe(201);
    expect(recoveredRes.body.data.assistantMessage.content).toContain('Recovered JWT authentication');

    // Delete document cascades chunks
    const delRes = await agent
      .delete(`/api/documents/${documentId}`)
      .set('x-csrf-token', csrfToken);
    expect(delRes.status).toBe(204);

    const afterDel = await agent.get(`/api/documents/${documentId}`);
    expect(afterDel.status).toBe(404);
  });
});
