import axios, { AxiosError } from 'axios';
import { env, getActiveEmbeddingConfig } from '../config/env.js';
import { ProviderError } from '../utils/errors.js';

export interface EmbeddingResult {
  vectors: number[][];
  model: string;
  provider: 'gemini' | 'openai';
  dimension: number;
  latencyMs: number;
  totalTokens: number;
}

export interface EmbeddingProvider {
  readonly providerName: 'gemini' | 'openai';
  readonly modelName: string;
  readonly dimension: number;
  embedTexts(texts: string[]): Promise<EmbeddingResult>;
}

class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly providerName = 'gemini' as const;
  readonly modelName = env.GEMINI_EMBEDDING_MODEL;
  readonly dimension = env.EMBEDDING_DIMENSION;

  async embedTexts(texts: string[]): Promise<EmbeddingResult> {
    if (!env.GEMINI_API_KEY) {
      throw new ProviderError(
        'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in .env to generate vector embeddings.',
        503,
        'MISSING_AI_API_KEY'
      );
    }

    const start = Date.now();
    const vectors: number[][] = [];

    try {
      // Batch in groups of 50 per Gemini API recommendations
      for (let i = 0; i < texts.length; i += 50) {
        const batch = texts.slice(i, i + 50);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:batchEmbedContents?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

        const response = await axios.post<{
          embeddings?: Array<{ values?: number[] }>;
        }>(
          url,
          {
            requests: batch.map((text) => ({
              model: `models/${this.modelName}`,
              content: { parts: [{ text }] },
              outputDimensionality: this.dimension,
            })),
          },
          { timeout: 25000 }
        );

        const items = response.data.embeddings ?? [];
        if (items.length !== batch.length) {
          throw new ProviderError(
            'Gemini embedding response count did not match input batch.',
            502,
            'EMBEDDING_BATCH_MISMATCH'
          );
        }

        for (const item of items) {
          if (!item.values || item.values.length !== this.dimension) {
            throw new ProviderError(
              `Embedding vector dimension mismatch: expected ${this.dimension}, received ${item.values?.length ?? 0}.`,
              502,
              'EMBEDDING_DIMENSION_MISMATCH'
            );
          }
          vectors.push(item.values);
        }
      }

      const totalChars = texts.reduce((acc, t) => acc + t.length, 0);
      return {
        vectors,
        model: this.modelName,
        provider: 'gemini',
        dimension: this.dimension,
        latencyMs: Date.now() - start,
        totalTokens: Math.ceil(totalChars / 4),
      };
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof AxiosError) {
        const status = err.response?.status;
        if (status === 429) {
          throw new ProviderError('Gemini embedding API rate limit reached.', 429, 'AI_RATE_LIMITED');
        }
        throw new ProviderError(
          `Gemini embedding request failed (${status ?? err.code ?? 'network error'}).`,
          502,
          'AI_EMBEDDING_FAILED'
        );
      }
      throw new ProviderError('Unexpected error calling Gemini embeddings.', 502, 'AI_EMBEDDING_FAILED');
    }
  }
}

class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly providerName = 'openai' as const;
  readonly modelName = env.OPENAI_EMBEDDING_MODEL;
  readonly dimension = env.EMBEDDING_DIMENSION;

  async embedTexts(texts: string[]): Promise<EmbeddingResult> {
    if (!env.OPENAI_API_KEY) {
      throw new ProviderError(
        'OPENAI_API_KEY is not configured.',
        503,
        'MISSING_AI_API_KEY'
      );
    }

    const start = Date.now();
    try {
      const response = await axios.post<{
        data?: Array<{ embedding: number[]; index: number }>;
        usage?: { total_tokens?: number };
      }>(
        'https://api.openai.com/v1/embeddings',
        {
          model: this.modelName,
          input: texts,
          dimensions: this.dimension,
        },
        {
          timeout: 25000,
          headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
        }
      );

      const items = [...(response.data.data ?? [])].sort((a, b) => a.index - b.index);
      const vectors = items.map((d) => d.embedding);

      if (vectors.length !== texts.length || vectors.some((v) => v.length !== this.dimension)) {
        throw new ProviderError('OpenAI embedding dimension mismatch.', 502, 'EMBEDDING_DIMENSION_MISMATCH');
      }

      return {
        vectors,
        model: this.modelName,
        provider: 'openai',
        dimension: this.dimension,
        latencyMs: Date.now() - start,
        totalTokens: response.data.usage?.total_tokens ?? 0,
      };
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof AxiosError && err.response?.status === 429) {
        throw new ProviderError('OpenAI embedding rate limit reached.', 429, 'AI_RATE_LIMITED');
      }
      throw new ProviderError('OpenAI embedding request failed.', 502, 'AI_EMBEDDING_FAILED');
    }
  }
}

let customEmbeddingProviderOverride: EmbeddingProvider | null = null;

export function setEmbeddingProviderForTesting(provider: EmbeddingProvider | null): void {
  customEmbeddingProviderOverride = provider;
}

export function getEmbeddingProvider(): EmbeddingProvider {
  if (customEmbeddingProviderOverride) {
    return customEmbeddingProviderOverride;
  }
  const active = getActiveEmbeddingConfig();
  return active.provider === 'openai'
    ? new OpenAIEmbeddingProvider()
    : new GeminiEmbeddingProvider();
}
