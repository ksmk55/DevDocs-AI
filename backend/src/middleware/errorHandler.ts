import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      message: `Route ${req.method} ${req.originalUrl} not found.`,
      code: 'ROUTE_NOT_FOUND',
    },
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File exceeds maximum allowed size (${Math.round(env.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB).`
        : err.message;
    res.status(400).json({
      error: {
        message,
        code: 'UPLOAD_ERROR',
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  const errorMessage = err instanceof Error ? err.message : 'Unknown internal error';
  logger.error('Unhandled API error', {
    method: req.method,
    path: req.originalUrl,
    error: errorMessage,
  });

  res.status(500).json({
    error: {
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected internal server error occurred.'
          : errorMessage,
      code: 'INTERNAL_SERVER_ERROR',
    },
  });
}
