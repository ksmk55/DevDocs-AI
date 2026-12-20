import axios, { AxiosError } from 'axios';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ProviderError } from '../utils/errors.js';

export const structuredRagOutputSchema = z.object({
  answer: z.string().min(1),
  citedChunkIds: z.array(z.string()).default([]),
  followUpSuggestions: z.array(z.string()).max(4).default([]),
  insufficientEvidence: z.boolean().default(false),
});

export type StructuredRagOutput = z.infer<typeof structuredRagOutputSchema>;

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateAnswerInput {
  systemInstruction: string;
  userPrompt: string;
  history: ChatTurnInput[];
}

export interface GenerateAnswerResult {
  output: StructuredRagOutput;
  provider: 'gemini' | 'openai';
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
}

export interface AIChatProvider {
  readonly providerName: 'gemini' | 'openai';
  readonly modelName: string;
  generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult>;
}

function parseJsonStrict(rawText: string): StructuredRagOutput {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new ProviderError('AI provider returned malformed JSON output.', 502, 'AI_INVALID_JSON');
  }

  const validated = structuredRagOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new ProviderError(
      'AI provider JSON did not satisfy structured output contract.',
      502,
      'AI_SCHEMA_VALIDATION_FAILED'
    );
  }
  return validated.data;
}

class GeminiChatProvider implements AIChatProvider {
  readonly providerName = 'gemini' as const;
  readonly modelName = env.GEMINI_CHAT_MODEL;

  async generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult> {
    if (!env.GEMINI_API_KEY) {
      throw new ProviderError(
        'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in .env to enable AI answers.',
        503,
        'MISSING_AI_API_KEY'
      );
    }

    const start = Date.now();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const contents = [
      ...input.history.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      {
        role: 'user',
        parts: [{ text: input.userPrompt }],
      },
    ];

    try {
      const response = await axios.post<{
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      }>(
        url,
        {
          systemInstruction: {
            parts: [{ text: input.systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.15,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        },
        { timeout: 30000 }
      );

      const rawText = response.data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        throw new ProviderError('Gemini returned an empty response.', 502, 'AI_EMPTY_RESPONSE');
      }

      const output = parseJsonStrict(rawText);
      const usage = response.data.usageMetadata;

      return {
        output,
        provider: 'gemini',
        model: this.modelName,
        promptTokens: usage?.promptTokenCount ?? 0,
        completionTokens: usage?.candidatesTokenCount ?? 0,
        totalTokens: usage?.totalTokenCount ?? 0,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof AxiosError) {
        const status = err.response?.status;
        if (status === 429) {
          throw new ProviderError('Gemini API rate limit reached.', 429, 'AI_RATE_LIMITED');
        }
        throw new ProviderError(
          `Gemini API call failed (${status ?? err.code ?? 'network error'}).`,
          502,
          'AI_GENERATION_FAILED'
        );
      }
      throw new ProviderError('Unexpected failure calling Gemini.', 502, 'AI_GENERATION_FAILED');
    }
  }
}

class OpenAIChatProvider implements AIChatProvider {
  readonly providerName = 'openai' as const;
  readonly modelName = env.OPENAI_CHAT_MODEL;

  async generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult> {
    if (!env.OPENAI_API_KEY) {
      throw new ProviderError('OPENAI_API_KEY is not configured.', 503, 'MISSING_AI_API_KEY');
    }

    const start = Date.now();
    try {
      const response = await axios.post<{
        choices?: Array<{ message?: { content?: string } }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      }>(
        'https://api.openai.com/v1/chat/completions',
        {
          model: this.modelName,
          temperature: 0.15,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: input.systemInstruction },
            ...input.history.map((h) => ({ role: h.role, content: h.content })),
            { role: 'user', content: input.userPrompt },
          ],
        },
        {
          timeout: 30000,
          headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
        }
      );

      const rawText = response.data.choices?.[0]?.message?.content ?? '';
      if (!rawText) {
        throw new ProviderError('OpenAI returned an empty response.', 502, 'AI_EMPTY_RESPONSE');
      }

      const output = parseJsonStrict(rawText);
      const usage = response.data.usage;

      return {
        output,
        provider: 'openai',
        model: this.modelName,
        promptTokens: usage?.prompt_tokens ?? 0,
        completionTokens: usage?.completion_tokens ?? 0,
        totalTokens: usage?.total_tokens ?? 0,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof AxiosError && err.response?.status === 429) {
        throw new ProviderError('OpenAI API rate limit reached.', 429, 'AI_RATE_LIMITED');
      }
      throw new ProviderError('OpenAI chat request failed.', 502, 'AI_GENERATION_FAILED');
    }
  }
}

let customChatProviderOverride: AIChatProvider | null = null;

export function setChatProviderForTesting(provider: AIChatProvider | null): void {
  customChatProviderOverride = provider;
}

export function getAIChatProvider(): AIChatProvider {
  if (customChatProviderOverride) {
    return customChatProviderOverride;
  }
  return env.AI_PRIMARY_PROVIDER === 'openai'
    ? new OpenAIChatProvider()
    : new GeminiChatProvider();
}
