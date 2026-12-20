import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderAtRoute, resetTestState, seedDemoAuth } from './testUtils';

function getMain(): HTMLElement {
  const main = document.querySelector('main');
  if (!main) throw new Error('Expected <main> landmark to exist');
  return main as HTMLElement;
}

function getDialog(): HTMLElement {
  const dialog = document.querySelector('[role="dialog"]');
  if (!dialog) throw new Error('Expected [role="dialog"] to be open');
  return dialog as HTMLElement;
}

describe('Core end-to-end interactive frontend workflows', () => {
  beforeEach(async () => {
    resetTestState();
    await seedDemoAuth();
  });

  it('creates, updates, and deletes a project across shared state', async () => {
    renderAtRoute('/projects');

    expect(await screen.findByText('DevDocs Core API')).toBeInTheDocument();

    fireEvent.click(within(getMain()).getByText(/^new project$/i));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument());

    const dialog = getDialog();
    fireEvent.change(within(dialog).getByLabelText(/project name/i), {
      target: { value: 'GraphQL Federation Hub' },
    });
    fireEvent.change(within(dialog).getByLabelText(/description/i), {
      target: { value: 'Schema stitching, subgraph auth directives, and caching specs.' },
    });
    fireEvent.click(within(dialog).getByText(/^create project$/i));

    expect(await screen.findByText('GraphQL Federation Hub', {}, { timeout: 5000 })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument());

    // Edit newly created project
    fireEvent.click(within(getMain()).getByLabelText(/edit graphql federation hub/i));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument());

    const editDialog = getDialog();
    fireEvent.change(within(editDialog).getByLabelText(/project name/i), {
      target: { value: 'GraphQL Gateway Docs' },
    });
    fireEvent.click(within(editDialog).getByText(/save changes/i));

    expect(await screen.findByText('GraphQL Gateway Docs', {}, { timeout: 5000 })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument());

    // Delete project
    fireEvent.click(within(getMain()).getByLabelText(/delete graphql gateway docs/i));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument());

    const confirmDialog = getDialog();
    fireEvent.click(within(confirmDialog).getByText(/^delete project$/i, { selector: 'button' }));

    await waitFor(
      () => {
        expect(screen.queryByText('GraphQL Gateway Docs')).not.toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });

  it('filters documents, uploads a demo markdown file, and reprocesses a failed document', async () => {
    const user = userEvent.setup();
    renderAtRoute('/documents');

    expect(await screen.findByText('deployment-runbook.txt')).toBeInTheDocument();

    // Filter by Failed status (MUI Select opens on mouseDown)
    const statusSelect = within(getMain()).getByLabelText(/status/i);
    fireEvent.mouseDown(statusSelect);
    const failedOption = await screen.findByText('Failed', { selector: 'li' });
    fireEvent.click(failedOption);

    await waitFor(() => {
      expect(screen.getByText('deployment-runbook.txt')).toBeInTheDocument();
      expect(screen.queryByText('architecture-overview.md')).not.toBeInTheDocument();
    });

    // Reprocess failed document and verify recovery
    fireEvent.click(within(getMain()).getByLabelText(/reprocess deployment-runbook\.txt/i));
    await waitFor(
      () => {
        expect(screen.queryByText('deployment-runbook.txt')).not.toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Reset filters and upload a new local Markdown file
    fireEvent.click(within(getMain()).getAllByText(/reset filters/i)[0]);
    fireEvent.click(within(getMain()).getByText(/upload document/i));

    const fileInput = await screen.findByTestId('upload-file-input');
    const demoFile = new File(
      ['# Caching Strategy\n\nRedis keys expire after 300 seconds.'],
      'caching-strategy.md',
      { type: 'text/markdown' }
    );
    await user.upload(fileInput, demoFile);

    const dialog = getDialog();
    fireEvent.click(within(dialog).getByText(/start demo upload/i));
    expect(
      await screen.findByText(/completed simulated indexing/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByText(/^done$/i));
    expect(await screen.findByText('caching-strategy.md', {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('asks AI Assistant, handles insufficient docs, and opens citation drawer', async () => {
    renderAtRoute('/assistant');

    await waitFor(
      () => {
        expect(screen.getByLabelText(/ask ai assistant question/i)).not.toBeDisabled();
      },
      { timeout: 5000 }
    );

    const composer = screen.getByLabelText(/ask ai assistant question/i);
    fireEvent.change(composer, { target: { value: 'How does authentication work?' } });
    fireEvent.click(within(getMain()).getByText(/ask question/i));

    await waitFor(
      () => {
        expect(screen.getAllByText(/authentication-jwt\.md/i).length).toBeGreaterThan(0);
      },
      { timeout: 5000 }
    );

    // Click citation card to open SourcePreviewDrawer
    const citationCards = within(getMain()).getAllByTestId('citation-card');
    fireEvent.click(citationCards[0]);

    expect(await screen.findByText(/cited excerpt/i, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/open document page/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/close source preview/i));

    await waitFor(
      () => {
        expect(screen.queryByText(/cited excerpt/i)).not.toBeInTheDocument();
      },
      { timeout: 5000 }
    );

    // Test honest fallback when docs lack information
    fireEvent.change(screen.getByLabelText(/ask ai assistant question/i), {
      target: { value: 'How do we configure quantum satellite telemetry?' },
    });
    fireEvent.click(within(getMain()).getByText(/ask question/i));

    expect(
      await screen.findByText(/not contain enough information/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('searches global mock documents and handles empty search states', async () => {
    renderAtRoute('/search');

    const searchInput = await screen.findByPlaceholderText(/search filenames, headings/i);
    fireEvent.change(searchInput, { target: { value: 'HMAC-SHA256' } });
    fireEvent.click(within(getMain()).getByText(/search docs/i));

    expect(
      await screen.findByText('webhooks-verification.md', {}, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/local text match \(demo\)/i)).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'zzznonexistentkeyword999' } });
    fireEvent.click(within(getMain()).getByText(/search docs/i));

    expect(
      await screen.findByText(/no text matches for/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('renames and deletes conversations', async () => {
    renderAtRoute('/conversations');

    expect(
      await screen.findByText(/how does authentication and csrf protection work\?/i)
    ).toBeInTheDocument();

    fireEvent.click(within(getMain()).getByLabelText(/rename how does authentication/i));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument());

    const renameDialog = getDialog();
    fireEvent.change(within(renameDialog).getByLabelText(/conversation title/i), {
      target: { value: 'Auth & CSRF Review' },
    });
    fireEvent.click(within(renameDialog).getByText(/save title/i));

    await waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument());
    expect(await screen.findByText('Auth & CSRF Review', {}, { timeout: 5000 })).toBeInTheDocument();

    fireEvent.click(within(getMain()).getByLabelText(/delete auth & csrf review/i));
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument());

    const deleteDialog = getDialog();
    fireEvent.click(within(deleteDialog).getByText(/^delete$/i));

    await waitFor(
      () => {
        expect(screen.queryByText('Auth & CSRF Review')).not.toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });

  it('updates theme mode in preferences', async () => {
    renderAtRoute('/settings/preferences');

    const darkBtn = await screen.findByText(/dark mode/i);
    fireEvent.click(darkBtn);
    await waitFor(() => {
      expect(window.localStorage.getItem('devdocs_ai_theme_mode')).toBe('dark');
    });
  });
});
