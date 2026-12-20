import type { DocumentFileType } from '../types/index.js';

export interface GeneratedChunk {
  chunkIndex: number;
  sectionHeading: string;
  pageNumber?: number;
  content: string;
  tokenCount: number;
  charCount: number;
}

export interface ChunkOptions {
  filename: string;
  fileType: DocumentFileType;
  targetTokens?: number;
  overlapTokens?: number;
}

export function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words * 1.3));
}

interface RawSection {
  heading: string;
  pageNumber?: number;
  body: string;
}

function splitIntoSections(
  text: string,
  filename: string,
  fileType: DocumentFileType
): RawSection[] {
  if (fileType === 'pdf') {
    const pages = text.split('\f');
    const pdfSections: RawSection[] = [];
    pages.forEach((pageText, idx) => {
      const trimmed = pageText.trim();
      if (!trimmed) return;
      const candidateLine = trimmed
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line.length > 3 && line.length < 90 && !/^\d{1,4}$/.test(line));
      const heading = candidateLine ?? `${filename} — Page ${idx + 1}`;
      pdfSections.push({
        heading,
        pageNumber: idx + 1,
        body: trimmed,
      });
    });
    return pdfSections;
  }

  // Markdown / TXT: split by headings (# .. ###)
  const cleanText = text.replace(/\f+/g, '\n\n');
  const lines = cleanText.split('\n');
  const sections: RawSection[] = [];
  let currentHeading = `${filename} — Overview`;
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      const content = buffer.join('\n').trim();
      if (content) {
        sections.push({ heading: currentHeading, body: content });
      }
      currentHeading = headingMatch[1].trim();
      buffer = [line];
    } else {
      buffer.push(line);
    }
  }

  const remaining = buffer.join('\n').trim();
  if (remaining) {
    sections.push({ heading: currentHeading, body: remaining });
  }

  return sections.length > 0 ? sections : [{ heading: filename, body: text }];
}

export function chunkDocumentText(text: string, options: ChunkOptions): GeneratedChunk[] {
  const targetTokens = Math.max(128, Math.min(2048, options.targetTokens ?? 512));
  const overlapTokens = Math.max(0, Math.min(Math.floor(targetTokens / 2), options.overlapTokens ?? 64));

  const targetChars = targetTokens * 4;
  const overlapChars = overlapTokens * 4;

  const sections = splitIntoSections(text, options.filename, options.fileType);
  const chunks: GeneratedChunk[] = [];

  for (const section of sections) {
    const paragraphs = section.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let current = '';
    for (const para of paragraphs) {
      if (current.length > 0 && current.length + para.length + 2 > targetChars) {
        chunks.push({
          chunkIndex: chunks.length,
          sectionHeading: section.heading,
          pageNumber: section.pageNumber,
          content: current.trim(),
          tokenCount: estimateTokens(current),
          charCount: current.trim().length,
        });

        const tail = overlapChars > 0 ? current.slice(-overlapChars).trim() : '';
        current = tail ? `${tail}\n\n${para}` : para;
      } else {
        current = current ? `${current}\n\n${para}` : para;
      }

      // Guard for single very long paragraph exceeding targetChars
      while (current.length > targetChars * 1.4) {
        const sliceEnd = current.lastIndexOf(' ', targetChars);
        const cutAt = sliceEnd > targetChars * 0.5 ? sliceEnd : targetChars;
        const head = current.slice(0, cutAt).trim();
        chunks.push({
          chunkIndex: chunks.length,
          sectionHeading: section.heading,
          pageNumber: section.pageNumber,
          content: head,
          tokenCount: estimateTokens(head),
          charCount: head.length,
        });
        const tail = overlapChars > 0 ? head.slice(-overlapChars).trim() : '';
        const rest = current.slice(cutAt).trim();
        current = tail ? `${tail} ${rest}` : rest;
      }
    }

    if (current.trim()) {
      chunks.push({
        chunkIndex: chunks.length,
        sectionHeading: section.heading,
        pageNumber: section.pageNumber,
        content: current.trim(),
        tokenCount: estimateTokens(current),
        charCount: current.trim().length,
      });
    }
  }

  return chunks;
}
