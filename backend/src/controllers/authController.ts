import type { Response } from 'express';
import {
  clearAuthCookies,
  generateCsrfToken,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../middleware/auth.js';
import { authService } from '../services/authService.js';
import type { AuthenticatedRequest } from '../types/index.js';
import { UnauthorizedError } from '../utils/errors.js';

export const authController = {
  async register(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await authService.register(req.body);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, result.accessToken, result.refreshToken, csrfToken);
    res.status(201).json({
      data: {
        user: result.user,
        expiresAt: result.expiresAt,
        isDemo: result.user.isDemo,
      },
    });
  },

  async login(req: AuthenticatedRequest, res: Response): Promise<void> {
    const result = await authService.login(req.body);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, result.accessToken, result.refreshToken, csrfToken);
    res.json({
      data: {
        user: result.user,
        expiresAt: result.expiresAt,
        isDemo: result.user.isDemo,
      },
    });
  },

  async refresh(req: AuthenticatedRequest, res: Response): Promise<void> {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawRefresh) {
      throw new UnauthorizedError('Refresh cookie missing.', 'REFRESH_MISSING');
    }
    const result = await authService.refresh(rawRefresh);
    const csrfToken = generateCsrfToken();
    setAuthCookies(res, result.accessToken, result.refreshToken, csrfToken);
    res.json({
      data: {
        user: result.user,
        expiresAt: result.expiresAt,
        isDemo: result.user.isDemo,
      },
    });
  },

  async logout(req: AuthenticatedRequest, res: Response): Promise<void> {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(req.user?.id, rawRefresh);
    clearAuthCookies(res);
    res.json({ data: { loggedOut: true } });
  },

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.json({ data: { user: req.user } });
  },

  async updateMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    const user = await authService.updateProfile(req.user!.id, req.body);
    res.json({ data: { user } });
  },
};
