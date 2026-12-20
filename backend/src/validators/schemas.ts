import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(80).optional(),
  company: z.string().trim().min(2).max(100).optional(),
});

export const projectCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(6).max(320),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#4F46E5'),
  icon: z
    .enum(['layers', 'shield', 'cpu', 'palette', 'terminal', 'database', 'book', 'rocket'])
    .default('layers'),
  defaultChunkSize: z.coerce.number().int().min(128).max(2048).default(512),
  defaultOverlap: z.coerce.number().int().min(0).max(512).default(64),
});

export const projectUpdateSchema = projectCreateSchema.partial().extend({
  isPinned: z.boolean().optional(),
});

export const conversationCreateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

export const conversationUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160),
});

export const askMessageSchema = z.object({
  question: z.string().trim().min(1, 'Question cannot be empty.').max(4000),
  documentIdFilter: z.string().optional(),
});

export const assistantAskSchema = z.object({
  projectId: z.string().min(1),
  conversationId: z.string().optional(),
  question: z.string().trim().min(1, 'Question cannot be empty.').max(4000),
  documentIdFilter: z.string().optional(),
});

export const searchSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required.').max(300),
  fileType: z.enum(['all', 'pdf', 'md', 'txt']).optional().default('all'),
  projectId: z.string().optional(),
  mode: z.enum(['hybrid', 'vector', 'keyword']).optional().default('hybrid'),
});

export const githubConnectSchema = z.object({
  repoUrl: z
    .string()
    .trim()
    .regex(
      /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/,
      'Enter a valid HTTPS GitHub repository URL.'
    ),
  branch: z.string().trim().min(1).max(80).default('main'),
  visibility: z.enum(['public', 'private']).default('public'),
});

export const settingsUpdateSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  sidebarCollapsed: z.boolean().optional(),
  defaultProjectId: z.string().optional(),
  notifications: z
    .object({
      processingComplete: z.boolean(),
      processingFailed: z.boolean(),
      weeklyDigest: z.boolean(),
      querySuggestions: z.boolean(),
    })
    .partial()
    .optional(),
  assistant: z
    .object({
      showRelevanceScores: z.boolean(),
      autoOpenFirstCitation: z.boolean(),
      codeBlockWrap: z.boolean(),
    })
    .partial()
    .optional(),
  privacy: z
    .object({
      retainLocalHistory: z.boolean(),
      maskSensitivePatterns: z.boolean(),
    })
    .partial()
    .optional(),
});
