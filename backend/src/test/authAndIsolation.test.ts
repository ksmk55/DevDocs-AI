import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

const app = createApp();

async function registerUser(email: string, name: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'StrongPassword123!',
  });
  expect(res.status).toBe(201);

  const setCookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  const csrfCookie = setCookies
    ?.find((c) => c.startsWith('devdocs_csrf='))
    ?.split(';')[0]
    .split('=')[1];
  expect(csrfCookie).toBeTruthy();

  return { agent, csrfToken: csrfCookie! };
}

describe('Authentication, CSRF protection, and multi-tenant isolation', () => {
  it('registers, refreshes tokens, inspects /me, and logs out', async () => {
    const { agent, csrfToken } = await registerUser('alice@devdocs.dev', 'Alice Engineer');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('alice@devdocs.dev');

    const refreshRes = await agent.post('/api/auth/refresh');
    expect(refreshRes.status).toBe(200);

    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('x-csrf-token', csrfToken);
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await agent.get('/api/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });

  it('rejects cookie-authenticated mutations missing X-CSRF-Token', async () => {
    const { agent } = await registerUser('csrf@devdocs.dev', 'CSRF Tester');

    const res = await agent.post('/api/projects').send({
      name: 'Blocked Project',
      description: 'Should fail without CSRF header.',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_MISMATCH');
  });

  it('prevents User B from accessing or modifying User A projects, documents, and conversations', async () => {
    const userA = await registerUser('owner-a@devdocs.dev', 'Owner A');
    const userB = await registerUser('attacker-b@devdocs.dev', 'User B');

    const projRes = await userA.agent
      .post('/api/projects')
      .set('x-csrf-token', userA.csrfToken)
      .send({
        name: 'Private Secret Project',
        description: 'Confidential engineering docs.',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.id as string;

    const uploadRes = await userA.agent
      .post(`/api/projects/${projectId}/documents`)
      .set('x-csrf-token', userA.csrfToken)
      .attach('file', Buffer.from('# Secret\n\nInternal token architecture.'), 'secret.md');
    expect(uploadRes.status).toBe(202);
    const documentId = uploadRes.body.data.document.id as string;

    const convRes = await userA.agent
      .post(`/api/projects/${projectId}/conversations`)
      .set('x-csrf-token', userA.csrfToken)
      .send({ title: 'Private Thread' });
    expect(convRes.status).toBe(201);
    const conversationId = convRes.body.data.id as string;

    // User B attempts cross-tenant reads & mutations
    const bProject = await userB.agent.get(`/api/projects/${projectId}`);
    expect(bProject.status).toBe(404);

    const bDeleteProject = await userB.agent
      .delete(`/api/projects/${projectId}`)
      .set('x-csrf-token', userB.csrfToken);
    expect(bDeleteProject.status).toBe(404);

    const bDocument = await userB.agent.get(`/api/documents/${documentId}`);
    expect(bDocument.status).toBe(404);

    const bConversation = await userB.agent.get(`/api/conversations/${conversationId}`);
    expect(bConversation.status).toBe(404);

    const bSearch = await userB.agent
      .post(`/api/projects/${projectId}/search`)
      .set('x-csrf-token', userB.csrfToken)
      .send({ query: 'Secret' });
    expect(bSearch.status).toBe(404);
  });
});
