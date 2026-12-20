import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const isTest = env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: 'Too many authentication attempts. Please try again later.',
      code: 'RATE_LIMITED',
    },
  },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: 'AI query rate limit exceeded. Please wait a moment before asking again.',
      code: 'AI_RATE_LIMITED',
    },
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 2000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      message: 'Too many requests. Please slow down.',
      code: 'RATE_LIMITED',
    },
  },
});
