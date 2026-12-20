import pdfParse from 'pdf-parse';
import { env } from '../config/env.js';
import type { DocumentFileType } from '../types/index.js';
import { BadRequestError } from '../utils/errors.js';

export interface ExtractionResult {
  text: string;
  pageCount?: number;
}

interface PdfPageData {
  getTextContent: (options?: {
    normalizeWhitespace?: boolean;
    disableCombineTextItems?: boolean;
  }) => Promise<{ items: Array<{ str?: string; transform?: number[] }> }>;
}

async function renderPdfPageWithSeparator(pageData: PdfPageData): Promise<string> {
  const content = await pageData.getTextContent({
    normalizeWhitespace: false,
    disableCombineTextItems: false,
  });
  let lastY: number | undefined;
  let text = '';
  for (const item of content.items) {
    const y = item.transform?.[5];
    const str = item.str ?? '';
    if (lastY === y || lastY === undefined) {
      text += str;
    } else {
      text += `\n${str}`;
    }
    lastY = y;
  }
  return `${text}\f`;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new BadRequestError(`${label} timed out after ${timeoutMs}ms.`, 'PARSER_TIMEOUT'));
    }, timeoutMs);

    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function extractDocumentText(
  buffer: Buffer,
  fileType: DocumentFileType
): Promise<ExtractionResult> {
  if (buffer.length === 0) {
    throw new BadRequestError('Uploaded file is empty.', 'EMPTY_FILE');
  }

  if (fileType === 'pdf') {
    const magic = buffer.subarray(0, 5).toString('ascii');
    if (!magic.startsWith('%PDF-')) {
      throw new BadRequestError('Malformed PDF file: missing %PDF- header.', 'MALFORMED_PDF');
    }

    try {
      const parsed = await withTimeout(
        pdfParse(buffer, { max: 200, pagerender: renderPdfPageWithSeparator }),
        env.PARSER_TIMEOUT_MS,
        'PDF extraction'
      );
      const text = parsed.text?.trim() ?? '';
      if (!text) {
        throw new BadRequestError(
          'PDF contains no extractable text (scanned image PDFs without OCR are not supported).',
          'NO_EXTRACTABLE_TEXT'
        );
      }
      return {
        text,
        pageCount: parsed.numpages || 1,
      };
    } catch (err) {
      if (err instanceof BadRequestError) throw err;
      throw new BadRequestError(
        `Unable to parse PDF file: ${err instanceof Error ? err.message : 'corrupted structure'}`,
        'PDF_PARSE_FAILED'
      );
    }
  }

  // Markdown / TXT validation: reject binary payloads containing null bytes
  if (buffer.includes(0x00)) {
    throw new BadRequestError(
      'File appears to contain binary null bytes and cannot be parsed as UTF-8 text.',
      'BINARY_TEXT_REJECTED'
    );
  }

  const decoded = buffer.toString('utf8').trim();
  if (!decoded) {
    throw new BadRequestError('Document contains no readable text content.', 'EMPTY_TEXT');
  }

  return { text: decoded };
}
