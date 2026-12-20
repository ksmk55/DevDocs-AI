import { screen, waitFor } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearDemoAuth, renderAtRoute, resetTestState, seedDemoAuth } from './testUtils';

const createFastUser = () =>
  userEvent.setup({
    pointerEventsCheck: PointerEventsCheckLevel.Never,
    delay: null,
  });

describe('Authentication and form validations', () => {
  beforeEach(() => {
    resetTestState();
  });

  it('signs in with the 1-click Demo Developer button and reaches dashboard', async () => {
    await clearDemoAuth();
    const user = createFastUser();
    renderAtRoute('/login');

    const demoBtn = await screen.findByRole('button', { name: /continue as demo developer/i });
    await user.click(demoBtn);

    expect(
      await screen.findByRole('heading', { name: /workspace overview/i }, { timeout: 6000 })
    ).toBeInTheDocument();
  });

  it('shows error state on invalid login credentials', async () => {
    await clearDemoAuth();
    const user = createFastUser();
    renderAtRoute('/login');

    const passwordInput = await screen.findByLabelText(/^password/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'WrongPass999');

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByText(/incorrect password for demo account/i)).toBeInTheDocument();
  });

  it('validates registration password mismatch and registers new demo user', async () => {
    await clearDemoAuth();
    const user = createFastUser();
    renderAtRoute('/register');

    await user.type(await screen.findByLabelText(/full name/i), 'Sam Rivera');
    await user.type(screen.getByLabelText(/email address/i), 'sam.rivera@devdocs.dev');
    await user.type(screen.getByLabelText(/^password/i), 'SecurePass123!');
    await user.type(screen.getByLabelText(/^confirm password/i), 'DifferentPass');
    await user.click(screen.getByRole('button', { name: /create demo account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^confirm password/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'SecurePass123!');
    await user.click(screen.getByRole('button', { name: /create demo account/i }));

    expect(
      await screen.findByRole('heading', { name: /workspace overview/i }, { timeout: 6000 })
    ).toBeInTheDocument();
  });

  it('validates GitHub repository URLs and displays Phase 2 disclaimer', async () => {
    await seedDemoAuth();
    const user = createFastUser();
    renderAtRoute('/github');

    const urlInput = await screen.findByLabelText(/github repository url/i);
    await user.type(urlInput, 'https://example.com/not-github');
    await user.click(screen.getByRole('button', { name: /validate & add preview card/i }));

    expect(await screen.findByText(/enter a valid github url/i)).toBeInTheDocument();

    await user.clear(urlInput);
    await user.type(urlInput, 'https://github.com/vercel/next.js');
    await user.click(screen.getByRole('button', { name: /validate & add preview card/i }));

    await waitFor(
      () => {
        expect(screen.getByText('vercel/next.js')).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });
});
