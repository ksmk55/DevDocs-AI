import type { Request } from 'express';

export interface AuthUserPayload {
  id: string;
  email: string;
  name: string;
  title: string;
  company: string;
  avatarInitials: string;
  createdAt: string;
  isDemo: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
  csrfToken?: string;
}

export type DocumentFileType = 'pdf' | 'md' | 'txt';
export type DocumentStatus = 'Uploaded' | 'Processing' | 'Indexed' | 'Failed';
export type ProcessingStageKey =
  | 'file_received'
  | 'text_extraction'
  | 'text_cleaning'
  | 'chunk_generation'
  | 'embedding_generation'
  | 'vector_indexing'
  | 'completed';

export interface ProcessingStageItem {
  key: ProcessingStageKey;
  label: string;
  description: string;
  state: 'pending' | 'in_progress' | 'completed' | 'failed';
  timestamp?: string;
  detail?: string;
}

export interface CitationDto {
  id: string;
  documentId: string;
  chunkId: string;
  projectId: string;
  filename: string;
  sectionOrPage: string;
  excerpt: string;
  relevanceScore: number;
  matchType: 'keyword-demo' | 'semantic-phase2';
}
