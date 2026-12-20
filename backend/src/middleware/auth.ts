import type { NextFunction, Response } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export const ACCESS_COOKIE_NAME = 'devdocs_access';
export const REFRESH_COOKIE_NAME = 'devdocs_refresh';
export const CSRF_COOKIE_NAME = 'devdocs_csrf';

export interface AccessTokenClaims {
  sub: string;
  email: string;
  type: 'access';
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  csrfToken: string
): void {
  const secure = env.COOKIE_SECURE || env.NODE_ENV === 'production';

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
    path: '/',
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, { path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

    const token = cookieToken || bearerToken;
    if (!token) {
      return next(new UnauthorizedError('Authentication token missing.'));
    }

    // Enforce CSRF double-submit protection on state-changing cookie-authenticated requests
    const isStateChanging = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
    if (isStateChanging && cookieToken && !bearerToken) {
      const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
      const csrfHeader = req.headers['x-csrf-token'] as string | undefined;
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        return next(new ForbiddenError('Invalid or missing CSRF token.', 'CSRF_MISMATCH'));
      }
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenClaims;
    if (decoded.type !== 'access') {
      return next(new UnauthorizedError('Invalid access token type.'));
    }

    const user = await UserModel.findById(decoded.sub).select('-passwordHash -refreshTokens').lean();
    if (!user) {
      return next(new UnauthorizedError('User account no longer exists.'));
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      title: user.title,
      company: user.company,
      avatarInitials: user.avatarInitials,
      createdAt: user.createdAt.toISOString(),
      isDemo: user.isDemo,
    };

    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired access token.'));
  }
}
