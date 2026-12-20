import { describe, expect, it } from 'vitest';
import { chunkDocumentText } from '../document-processing/chunkText.js';
import { cleanExtractedText } from '../document-processing/cleanText.js';
import { extractDocumentText } from '../document-processing/extractText.js';
import { isEligibleGitHubFile } from '../github/githubSyncService.js';
import { redactSecrets } from '../utils/secrets.js';

describe('Document processing, chunking, secret redaction, and GitHub filters', () => {
  it('extracts Markdown and rejects malformed PDFs and binary payloads', async () => {
    const mdRes = await extractDocumentText(
      Buffer.from('# Auth Guide\n\nUses JWT cookies.', 'utf8'),
      'md'
    );
    expect(mdRes.text).toContain('# Auth Guide');

    await expect(
      extractDocumentText(Buffer.from('not-a-pdf-header', 'utf8'), 'pdf')
    ).rejects.toThrow(/malformed pdf/i);

    await expect(
      extractDocumentText(Buffer.from([0x41, 0x00, 0x42]), 'txt')
    ).rejects.toThrow(/binary null bytes/i);
  });

  it('cleans text and redacts sensitive secrets and connection strings', () => {
    const raw =
      'API_KEY\r\nGEMINI_API_KEY=AIzaSyDummySecretValue1234567890\nURI=mongodb+srv://admin:SuperSecretPass@cluster0.mongodb.net/db\nToken: ghp_1234567890abcdefghij123456';
    const cleaned = cleanExtractedText(raw, true);

    expect(cleaned).not.toContain('AIzaSyDummySecretValue1234567890');
    expect(cleaned).not.toContain('SuperSecretPass');
    expect(cleaned).not.toContain('ghp_1234567890abcdefghij123456');
    expect(redactSecrets(cleaned)).toContain('[REDACTED');
  });

  it('chunks Markdown sections with headings, overlap, and token counts', () => {
    const content = `# Architecture\n\nExpress handles HTTP routing and Zod validation.\n\nMongoDB stores metadata and document chunks.\n\n## Security\n\nPasswords use bcrypt with cost factor 12.`;
    const chunks = chunkDocumentText(content, {
      filename: 'architecture.md',
      fileType: 'md',
      targetTokens: 128,
      overlapTokens: 32,
    });

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].sectionHeading).toBe('Architecture');
    expect(chunks[chunks.length - 1].sectionHeading).toBe('Security');
    expect(chunks[0].tokenCount).toBeGreaterThan(0);
    expect(chunks[0].charCount).toBe(chunks[0].content.length);

    const pdfChunks = chunkDocumentText(
      '1\n\nIntroduction to OS\n\nKernel manages hardware.\f2\n\nProcess Scheduling\n\nCPU scheduler picks tasks.',
      { filename: 'notes.pdf', fileType: 'pdf' }
    );
    expect(pdfChunks).toHaveLength(2);
    expect(pdfChunks[0].pageNumber).toBe(1);
    expect(pdfChunks[0].sectionHeading).toBe('Introduction to OS');
    expect(pdfChunks[1].pageNumber).toBe(2);
    expect(pdfChunks[1].sectionHeading).toBe('Process Scheduling');
  });

  it('filters out node_modules, .git, secrets, and binary files for GitHub sync', () => {
    expect(isEligibleGitHubFile('docs/architecture.md', 2048)).toBe(true);
    expect(isEligibleGitHubFile('README.md', 4096)).toBe(true);
    expect(isEligibleGitHubFile('node_modules/pkg/README.md', 512)).toBe(false);
    expect(isEligibleGitHubFile('dist/bundle.txt', 512)).toBe(false);
    expect(isEligibleGitHubFile('.git/config', 256)).toBe(false);
    expect(isEligibleGitHubFile('.env.production', 256)).toBe(false);
    expect(isEligibleGitHubFile('certs/private.pem', 256)).toBe(false);
    expect(isEligibleGitHubFile('src/logo.png', 256)).toBe(false);
  });
});
