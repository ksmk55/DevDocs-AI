import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  MONGODB_URI: z.string().default('mongodb://localhost:27017/devdocs_ai'),
  USE_ATLAS_VECTOR_SEARCH: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  MONGODB_VECTOR_INDEX: z.string().default('chunk_vector_idx'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-only-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-only-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(7),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  AI_PRIMARY_PROVIDER: z.enum(['gemini', 'openai']).default('gemini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_CHAT_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
  EMBEDDING_DIMENSION: z.coerce.number().int().min(64).max(4096).default(768),

  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_CHAT_MODEL: z.string().default('gpt-4o-mini'),
  OPENAI_EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),

  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(6),
  RAG_SIMILARITY_THRESHOLD: z.coerce.number().min(0).max(1).default(0.55),
  RAG_MAX_CONTEXT_TOKENS: z.coerce.number().int().min(500).max(32000).default(4500),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(15 * 1024 * 1024),
  USER_STORAGE_QUOTA_BYTES: z.coerce.number().int().positive().default(100 * 1024 * 1024),
  PARSER_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(25000),

  GITHUB_TOKEN: z.string().optional().default(''),
  GITHUB_MAX_FILES: z.coerce.number().int().min(1).max(200).default(40),
  GITHUB_MAX_FILE_BYTES: z.coerce.number().int().min(1024).max(5 * 1024 * 1024).default(512 * 1024),

  RUN_IN_PROCESS_WORKER: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(300).max(30000).default(2000),
});

export type EnvConfig = z.infer<typeof envSchema>;

export const env: EnvConfig = envSchema.parse(process.env);

export function getAllowedOrigins(): string[] {
  return env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function getActiveEmbeddingConfig(): {
  provider: 'gemini' | 'openai';
  model: string;
  dimension: number;
} {
  if (env.AI_PRIMARY_PROVIDER === 'openai') {
    return {
      provider: 'openai',
      model: env.OPENAI_EMBEDDING_MODEL,
      dimension: env.EMBEDDING_DIMENSION,
    };
  }
  return {
    provider: 'gemini',
    model: env.GEMINI_EMBEDDING_MODEL,
    dimension: env.EMBEDDING_DIMENSION,
  };
}
