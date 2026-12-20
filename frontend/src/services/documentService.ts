import { buildStages } from '../mock/documents';
import { mockRepository } from '../mock/repository';
import type { DocumentChunk, DocumentFileType, DocumentRecord, DocumentStatus } from '../types';
import { triggerLocalFileDownload } from '../utils/formatters';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';

export interface DocumentListParams {
  projectId?: string;
  search?: string;
  fileType?: DocumentFileType | 'all';
  status?: DocumentStatus | 'all';
  sortBy?: 'uploadedAt' | 'filename' | 'sizeBytes' | 'chunkCount';
  sortOrder?: 'asc' | 'desc';
}

export interface UploadDocumentInput {
  projectId: string;
  file: File;
  simulateFailure?: boolean;
}

function getFileType(filename: string): DocumentFileType {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  return 'txt';
}

function splitIntoDemoChunks(
  documentId: string,
  projectId: string,
  filename: string,
  content: string,
  fileType: DocumentFileType
): DocumentChunk[] {
  const now = new Date().toISOString();
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0) {
    return [
      {
        id: `chk-${documentId}-0`,
        documentId,
        projectId,
        chunkIndex: 0,
        sectionHeading: `${filename} — Demo Summary`,
        pageNumber: fileType === 'pdf' ? 1 : undefined,
        content: `Demo extracted text from ${filename}.`,
        tokenCount: 18,
        charCount: 40,
        createdAt: now,
      },
    ];
  }

  const grouped: string[] = [];
  let buffer = '';
  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length > 480 && buffer.length > 0) {
      grouped.push(buffer.trim());
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer.trim()) {
    grouped.push(buffer.trim());
  }

  return grouped.slice(0, 12).map((text, index) => {
    const headingMatch = text.match(/^#{1,3}\s+(.+)$/m);
    const sectionHeading = headingMatch
      ? headingMatch[1].trim()
      : `${filename} — Section ${index + 1}`;
    const words = text.split(/\s+/).filter(Boolean).length;

    return {
      id: `chk-${documentId}-${index}`,
      documentId,
      projectId,
      chunkIndex: index,
      sectionHeading,
      pageNumber: fileType === 'pdf' ? index + 1 : undefined,
      content: text,
      tokenCount: Math.max(12, Math.round(words * 1.3)),
      charCount: text.length,
      createdAt: now,
    };
  });
}

async function extractDemoFileContent(file: File, fileType: DocumentFileType): Promise<string> {
  if (fileType === 'md' || fileType === 'txt') {
    try {
      const text = await file.text();
      if (text.trim().length > 0) {
        return text.slice(0, 24000);
      }
    } catch {
      // Fallback below
    }
  }

  return `# ${file.name} (Phase 1 Demo Preview)\n\n## File Metadata\n- Filename: ${file.name}\n- Type: ${fileType.toUpperCase()}\n- Size: ${file.size} bytes`;
}

async function pollDocumentStatusUntilSettled(
  docId: string,
  initialDoc: DocumentRecord,
  onStageAdvance?: (stageIndex: number, doc: DocumentRecord) => void
): Promise<DocumentRecord> {
  for (let attempt = 0; attempt < 45; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const statusPayload = await apiClient.get<{
      status: DocumentStatus;
      currentStageIndex: number;
      stages: DocumentRecord['stages'];
      chunkCount: number;
      errorMessage?: string;
    }>(`/documents/${encodeURIComponent(docId)}/status`);

    const snapshot: DocumentRecord = {
      ...initialDoc,
      status: statusPayload.status,
      currentStageIndex: statusPayload.currentStageIndex,
      stages: statusPayload.stages,
      chunkCount: statusPayload.chunkCount,
      errorMessage: statusPayload.errorMessage,
    };

    onStageAdvance?.(statusPayload.currentStageIndex, snapshot);

    if (statusPayload.status === 'Indexed' || statusPayload.status === 'Failed') {
      const detail = await apiClient.get<{ document: DocumentRecord }>(
        `/documents/${encodeURIComponent(docId)}`
      );
      return detail.document;
    }
  }

  return initialDoc;
}

export const documentService = {
  async list(params?: DocumentListParams): Promise<DocumentRecord[]> {
    if (!API_CONFIG.useMockServices) {
      if (params?.projectId && params.projectId !== 'all') {
        return apiClient.get<DocumentRecord[]>(
          `/projects/${encodeURIComponent(params.projectId)}/documents`,
          { params }
        );
      }
      return apiClient.get<DocumentRecord[]>('/documents', { params });
    }

    await simulateMockLatency(130);
    let docs = [...mockRepository.getState().documents];

    if (params?.projectId && params.projectId !== 'all') {
      docs = docs.filter((d) => d.projectId === params.projectId);
    }

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      docs = docs.filter(
        (d) =>
          d.filename.toLowerCase().includes(q) ||
          d.extractedPreview.toLowerCase().includes(q)
      );
    }

    if (params?.fileType && params.fileType !== 'all') {
      docs = docs.filter((d) => d.fileType === params.fileType);
    }

    if (params?.status && params.status !== 'all') {
      docs = docs.filter((d) => d.status === params.status);
    }

    const sortBy = params?.sortBy ?? 'uploadedAt';
    const order = params?.sortOrder === 'asc' ? 1 : -1;

    docs.sort((a, b) => {
      if (sortBy === 'filename') return a.filename.localeCompare(b.filename) * order;
      if (sortBy === 'sizeBytes') return (a.sizeBytes - b.sizeBytes) * order;
      if (sortBy === 'chunkCount') return (a.chunkCount - b.chunkCount) * order;
      return (new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime()) * order;
    });

    return docs;
  },

  async getById(documentId: string): Promise<{ document: DocumentRecord; chunks: DocumentChunk[] }> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<{ document: DocumentRecord; chunks: DocumentChunk[] }>(
        `/documents/${encodeURIComponent(documentId)}`
      );
    }

    await simulateMockLatency(120);
    const state = mockRepository.getState();
    const document = state.documents.find((d) => d.id === documentId);
    if (!document) {
      throw new ApiClientError({
        message: `Document "${documentId}" was not found.`,
        code: 'DOCUMENT_NOT_FOUND',
        status: 404,
      });
    }
    const chunks = state.chunks
      .filter((c) => c.documentId === documentId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex);

    return { document, chunks };
  },

  async uploadDemoDocument(
    input: UploadDocumentInput,
    onStageAdvance?: (stageIndex: number, doc: DocumentRecord) => void
  ): Promise<DocumentRecord> {
    if (!API_CONFIG.useMockServices) {
      const formData = new FormData();
      formData.append('file', input.file);
      const created = await apiClient.postForm<{ document: DocumentRecord }>(
        `/projects/${encodeURIComponent(input.projectId)}/documents`,
        formData
      );
      onStageAdvance?.(0, created.document);
      return pollDocumentStatusUntilSettled(created.document.id, created.document, onStageAdvance);
    }

    const fileType = getFileType(input.file.name);
    const rawContent = await extractDemoFileContent(input.file, fileType);
    const now = new Date().toISOString();
    const docId = `doc-${Date.now()}`;

    const initialDoc: DocumentRecord = {
      id: docId,
      projectId: input.projectId,
      filename: input.file.name,
      fileType,
      sizeBytes: Math.max(input.file.size, rawContent.length),
      uploadedAt: now,
      updatedAt: now,
      status: 'Uploaded',
      chunkCount: 0,
      pageCount:
        fileType === 'pdf'
          ? Math.max(1, Math.min(18, Math.ceil(input.file.size / 35000)))
          : undefined,
      currentStageIndex: 0,
      stages: buildStages(1, undefined, now),
      extractedPreview: rawContent.slice(0, 320),
      rawContent,
      isDemo: true,
    };

    mockRepository.update((draft) => {
      draft.documents.unshift(initialDoc);
      const item = draft.checklist.find((c) => c.id === 'chk-step-2');
      if (item) item.completed = true;
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId: input.projectId,
        documentId: docId,
        type: 'document_uploaded',
        title: `Uploaded ${input.file.name} (Demo)`,
        description: 'Added file to demo queue and initiated simulated 7-stage pipeline.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: now,
        status: 'info',
      });
    });

    onStageAdvance?.(0, initialDoc);
    const stageStepDelay = import.meta.env.MODE === 'test' ? 10 : 260;

    for (let stageIdx = 1; stageIdx <= 6; stageIdx += 1) {
      await simulateMockLatency(stageStepDelay);

      if (input.simulateFailure && stageIdx === 2) {
        const failedAt = new Date().toISOString();
        let failedDoc = initialDoc;
        mockRepository.update((draft) => {
          const idx = draft.documents.findIndex((d) => d.id === docId);
          if (idx === -1) return;
          failedDoc = {
            ...draft.documents[idx],
            status: 'Failed',
            updatedAt: failedAt,
            currentStageIndex: 2,
            errorMessage: 'Simulated demo pipeline failure at Text cleaning stage.',
            stages: buildStages(2, 2, failedAt),
          };
          draft.documents[idx] = failedDoc;
          draft.activity.unshift({
            id: `act-${Date.now()}-${stageIdx}`,
            projectId: input.projectId,
            documentId: docId,
            type: 'document_failed',
            title: `Demo processing failed for ${input.file.name}`,
            description: 'Simulated parser failure — click Reprocess to retry.',
            actorName: 'Demo Worker',
            timestamp: failedAt,
            status: 'error',
          });
        });
        onStageAdvance?.(2, failedDoc);
        return failedDoc;
      }

      const isFinal = stageIdx === 6;
      const stepTime = new Date().toISOString();
      let updatedDoc = initialDoc;

      mockRepository.update((draft) => {
        const idx = draft.documents.findIndex((d) => d.id === docId);
        if (idx === -1) return;

        const chunks = isFinal
          ? splitIntoDemoChunks(docId, input.projectId, input.file.name, rawContent, fileType)
          : [];

        if (isFinal) {
          draft.chunks = draft.chunks.filter((c) => c.documentId !== docId).concat(chunks);
        }

        updatedDoc = {
          ...draft.documents[idx],
          status: isFinal ? 'Indexed' : 'Processing',
          updatedAt: stepTime,
          currentStageIndex: stageIdx,
          chunkCount: isFinal ? chunks.length : 0,
          stages: buildStages(isFinal ? 7 : stageIdx + 1, undefined, stepTime),
        };
        draft.documents[idx] = updatedDoc;

        if (isFinal) {
          draft.activity.unshift({
            id: `act-${Date.now()}-done`,
            projectId: input.projectId,
            documentId: docId,
            type: 'document_indexed',
            title: `Indexed ${input.file.name} (Demo)`,
            description: `Generated ${chunks.length} searchable demo chunks (embeddings simulated).`,
            actorName: 'Demo Worker',
            timestamp: stepTime,
            status: 'success',
          });
          draft.notifications.unshift({
            id: `notif-${Date.now()}`,
            title: 'Demo document indexed',
            message: `${input.file.name} finished simulated processing with ${chunks.length} chunks.`,
            timestamp: stepTime,
            read: false,
            type: 'success',
            link: `/documents/${docId}`,
          });
        }
      });

      onStageAdvance?.(stageIdx, updatedDoc);
    }

    const finalDoc = mockRepository.getState().documents.find((d) => d.id === docId);
    return finalDoc ?? initialDoc;
  },

  async reprocess(documentId: string): Promise<DocumentRecord> {
    if (!API_CONFIG.useMockServices) {
      const res = await apiClient.post<{ document: DocumentRecord }>(
        `/documents/${encodeURIComponent(documentId)}/reprocess`
      );
      return pollDocumentStatusUntilSettled(documentId, res.document);
    }

    const existing = mockRepository.getState().documents.find((d) => d.id === documentId);
    if (!existing) {
      throw new ApiClientError({
        message: 'Document not found.',
        code: 'DOCUMENT_NOT_FOUND',
        status: 404,
      });
    }

    const stageStepDelay = import.meta.env.MODE === 'test' ? 10 : 220;

    mockRepository.update((draft) => {
      const idx = draft.documents.findIndex((d) => d.id === documentId);
      if (idx === -1) return;
      draft.documents[idx] = {
        ...draft.documents[idx],
        status: 'Processing',
        errorMessage: undefined,
        currentStageIndex: 1,
        stages: buildStages(2, undefined, new Date().toISOString()),
        updatedAt: new Date().toISOString(),
      };
    });

    for (let stageIdx = 2; stageIdx <= 6; stageIdx += 1) {
      await simulateMockLatency(stageStepDelay);
      const isFinal = stageIdx === 6;
      const now = new Date().toISOString();

      mockRepository.update((draft) => {
        const idx = draft.documents.findIndex((d) => d.id === documentId);
        if (idx === -1) return;
        const doc = draft.documents[idx];

        let chunksCount = draft.chunks.filter((c) => c.documentId === documentId).length;
        if (isFinal && chunksCount === 0) {
          const generated = splitIntoDemoChunks(
            doc.id,
            doc.projectId,
            doc.filename,
            doc.rawContent,
            doc.fileType
          );
          draft.chunks.push(...generated);
          chunksCount = generated.length;
        }

        draft.documents[idx] = {
          ...doc,
          status: isFinal ? 'Indexed' : 'Processing',
          errorMessage: undefined,
          chunkCount: isFinal ? chunksCount : doc.chunkCount,
          currentStageIndex: stageIdx,
          stages: buildStages(isFinal ? 7 : stageIdx + 1, undefined, now),
          updatedAt: now,
        };

        if (isFinal) {
          const checklistItem = draft.checklist.find((c) => c.id === 'chk-step-4');
          if (checklistItem) checklistItem.completed = true;
          draft.activity.unshift({
            id: `act-${Date.now()}`,
            projectId: doc.projectId,
            documentId: doc.id,
            type: 'document_reprocessed',
            title: `Reprocessed ${doc.filename} (Demo)`,
            description: `Completed all 7 simulated stages with ${chunksCount} indexed chunks.`,
            actorName: 'Demo Worker',
            timestamp: now,
            status: 'success',
          });
        }
      });
    }

    const updated = mockRepository.getState().documents.find((d) => d.id === documentId);
    if (!updated) {
      throw new ApiClientError({
        message: 'Document disappeared during reprocessing.',
        code: 'DOCUMENT_NOT_FOUND',
        status: 404,
      });
    }
    return updated;
  },

  async downloadDocument(doc: DocumentRecord): Promise<void> {
    if (API_CONFIG.useMockServices) {
      triggerLocalFileDownload(doc.filename, doc.rawContent);
      return;
    }

    const { blob, filename } = await apiClient.getBlob(
      `/documents/${encodeURIComponent(doc.id)}/download`
    );
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = filename ?? doc.filename;
    window.document.body.appendChild(anchor);
    anchor.click();
    window.document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  },

  async remove(documentId: string): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.delete(`/documents/${encodeURIComponent(documentId)}`);
      return;
    }

    await simulateMockLatency(150);
    const existing = mockRepository.getState().documents.find((d) => d.id === documentId);
    if (!existing) {
      throw new ApiClientError({
        message: 'Document not found.',
        code: 'DOCUMENT_NOT_FOUND',
        status: 404,
      });
    }

    mockRepository.update((draft) => {
      draft.documents = draft.documents.filter((d) => d.id !== documentId);
      draft.chunks = draft.chunks.filter((c) => c.documentId !== documentId);
      draft.activity.unshift({
        id: `act-${Date.now()}`,
        projectId: existing.projectId,
        type: 'document_deleted',
        title: `Deleted ${existing.filename}`,
        description: 'Removed demo document and associated chunks.',
        actorName: draft.users[0]?.name ?? 'Demo User',
        timestamp: new Date().toISOString(),
        status: 'warning',
      });
    });
  },
};
