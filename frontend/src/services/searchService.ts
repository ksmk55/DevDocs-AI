import { mockRepository } from '../mock/repository';
import type { DocumentFileType, SearchResult } from '../types';
import { API_CONFIG, apiClient, simulateMockLatency } from './apiClient';

export interface SearchQueryInput {
  query: string;
  projectId?: string;
  fileType?: DocumentFileType | 'all';
}

const RECENT_SEARCHES_KEY = 'devdocs_ai_recent_searches';

export const searchService = {
  getRecentSearches(): string[] {
    if (!API_CONFIG.useMockServices && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
        return raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        return [];
      }
    }
    return mockRepository.getState().recentSearches;
  },

  async searchDocuments(input: SearchQueryInput): Promise<SearchResult[]> {
    const trimmed = input.query.trim();
    if (!trimmed) {
      return [];
    }

    if (!API_CONFIG.useMockServices) {
      const endpoint =
        input.projectId && input.projectId !== 'all'
          ? `/projects/${encodeURIComponent(input.projectId)}/search`
          : '/search';
      const results = await apiClient.post<SearchResult[]>(endpoint, {
        query: trimmed,
        projectId: input.projectId,
        fileType: input.fileType ?? 'all',
        mode: 'hybrid',
      });
      if (typeof window !== 'undefined') {
        try {
          const prev = this.getRecentSearches();
          const next = [trimmed, ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 6);
          window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return results;
    }

    await simulateMockLatency(150);
    const terms = trimmed
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 1);

    const state = mockRepository.getState();
    const projectMap = new Map(state.projects.map((p) => [p.id, p]));
    const docMap = new Map(state.documents.map((d) => [d.id, d]));

    const results: SearchResult[] = [];

    for (const chunk of state.chunks) {
      const doc = docMap.get(chunk.documentId);
      const project = projectMap.get(chunk.projectId);
      if (!doc || !project || doc.status !== 'Indexed') continue;

      if (input.projectId && input.projectId !== 'all' && doc.projectId !== input.projectId) {
        continue;
      }

      if (input.fileType && input.fileType !== 'all' && doc.fileType !== input.fileType) {
        continue;
      }

      const haystack = `${doc.filename} ${chunk.sectionHeading} ${chunk.content}`.toLowerCase();
      const matchedTerms = terms.filter((term) => haystack.includes(term));

      if (matchedTerms.length === 0) continue;

      const exactPhraseBonus = haystack.includes(trimmed.toLowerCase()) ? 0.15 : 0;
      const headingBonus = matchedTerms.some((t) =>
        chunk.sectionHeading.toLowerCase().includes(t)
      )
        ? 0.08
        : 0;
      const ratio = matchedTerms.length / Math.max(terms.length, 1);
      const relevanceScore = Math.min(
        0.99,
        Number((0.55 + ratio * 0.25 + exactPhraseBonus + headingBonus).toFixed(2))
      );

      results.push({
        id: `sr-${chunk.id}`,
        documentId: doc.id,
        chunkId: chunk.id,
        projectId: project.id,
        projectName: project.name,
        projectColor: project.color,
        filename: doc.filename,
        fileType: doc.fileType,
        sectionHeading: chunk.sectionHeading,
        pageNumber: chunk.pageNumber,
        excerpt: chunk.content,
        matchedTerms,
        relevanceScore,
        matchLabel: 'Local text match (Demo)',
      });
    }

    results.sort((a, b) => b.relevanceScore - a.relevanceScore);

    mockRepository.update((draft) => {
      draft.recentSearches = [
        trimmed,
        ...draft.recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, 6);
    });

    return results;
  },

  clearRecentSearches(): void {
    if (!API_CONFIG.useMockServices && typeof window !== 'undefined') {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
      return;
    }
    mockRepository.update((draft) => {
      draft.recentSearches = [];
    });
  },
};
