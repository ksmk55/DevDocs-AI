import { redactSecrets } from '../utils/secrets.js';

export function cleanExtractedText(raw: string, maskSecrets = true): string {
  // Strip control characters except newlines and tabs, normalize CRLF -> LF
  let cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000E-\u001F\u007F]/g, '');

  // Collapse 3+ consecutive newlines to 2 and trim trailing line whitespace
  cleaned = cleaned
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (maskSecrets) {
    cleaned = redactSecrets(cleaned);
  }

  return cleaned;
}
