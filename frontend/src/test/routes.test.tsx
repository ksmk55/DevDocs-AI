import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearDemoAuth, renderAtRoute, resetTestState, seedDemoAuth } from './testUtils';

describe('Application routes coverage', () => {
  beforeEach(async () => {
    resetTestState();
    await seedDemoAuth();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    await clearDemoAuth();
    renderAtRoute('/dashboard');
    expect(await screen.findByRole('heading', { name: /sign in to devdocs ai/i })).toBeInTheDocument();
  });

  it('renders /login and /register', async () => {
    await clearDemoAuth();
    const { unmount } = renderAtRoute('/login');
    expect(await screen.findByText(/continue as demo developer/i)).toBeInTheDocument();
    unmount();

    renderAtRoute('/register');
    expect(await screen.findByRole('heading', { name: /create demo account/i })).toBeInTheDocument();
  });

  const authenticatedRouteCases: Array<{ path: string; matcher: RegExp }> = [
    { path: '/dashboard', matcher: /workspace overview/i },
    { path: '/projects', matcher: /^projects$/i },
    { path: '/projects/new', matcher: /create new project/i },
    { path: '/projects/proj-devdocs-api', matcher: /devdocs core api/i },
    { path: '/projects/proj-devdocs-api/documents', matcher: /architecture-overview\.md/i },
    { path: '/projects/proj-devdocs-api/assistant', matcher: /suggested developer questions/i },
    { path: '/projects/proj-devdocs-api/settings', matcher: /project settings/i },
    { path: '/documents', matcher: /all documents/i },
    { path: '/documents/doc-arch-overview', matcher: /document processing pipeline/i },
    { path: '/assistant', matcher: /ai documentation assistant/i },
    { path: '/conversations', matcher: /^conversations$/i },
    { path: '/conversations/conv-auth-flow', matcher: /how does authentication work in this project\?/i },
    { path: '/search', matcher: /document search/i },
    { path: '/github', matcher: /github repositories/i },
    { path: '/activity', matcher: /workspace activity/i },
    { path: '/settings', matcher: /ai provider architecture/i },
    { path: '/settings/profile', matcher: /profile details/i },
    { path: '/settings/preferences', matcher: /appearance/i },
    { path: '/some/unknown/path', matcher: /page not found/i },
  ];

  it.each(authenticatedRouteCases)('renders $path', async ({ path, matcher }) => {
    renderAtRoute(path);
    await waitFor(
      () => {
        expect(screen.getAllByText(matcher).length).toBeGreaterThan(0);
      },
      { timeout: 3000 }
    );
  });
});
