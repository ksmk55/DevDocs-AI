import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

const tempUploadDir = path.resolve(process.cwd(), env.UPLOAD_DIR, '_tmp');
fs.mkdirSync(tempUploadDir, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.md', '.markdown', '.txt']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/markdown',
  'text/x-markdown',
  'text/plain',
  'application/octet-stream', // Some browsers send octet-stream for .md files
]);

export function sanitizeFilename(original: string): string {
  const base = path.basename(original).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 140) || 'document.txt';
}

export const uploadMiddleware = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(tempUploadDir, { recursive: true });
      cb(null, tempUploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new BadRequestError(
          'Unsupported file extension. Only .pdf, .md, .markdown, and .txt files are allowed.',
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new BadRequestError(
          `Unsupported MIME type "${file.mimetype}".`,
          'UNSUPPORTED_MIME_TYPE'
        )
      );
      return;
    }

    cb(null, true);
  },
});
