import { z } from 'zod';

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters.')
    .max(60, 'Project name must be under 60 characters.'),
  description: z
    .string()
    .trim()
    .min(6, 'Provide a brief description (at least 6 characters).')
    .max(320, 'Description must be under 320 characters.'),
  color: z.string().min(4),
  icon: z.enum(['layers', 'shield', 'cpu', 'palette', 'terminal', 'database', 'book', 'rocket']),
  defaultChunkSize: z.coerce.number().int().min(128).max(2048),
  defaultOverlap: z.coerce.number().int().min(0).max(512),
});

export type ProjectFormValues = z.infer<typeof projectSchema>;
