import { Router } from 'express';
import { conversationController } from '../controllers/conversationController.js';
import {
  dashboardController,
  githubController,
  searchController,
  settingsController,
} from '../controllers/workspaceController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assistantAskSchema, searchSchema, settingsUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.post(
  '/assistant/ask',
  aiRateLimiter,
  validateRequest({ body: assistantAskSchema }),
  asyncHandler(conversationController.askAssistant)
);

router.post(
  '/search',
  aiRateLimiter,
  validateRequest({ body: searchSchema }),
  asyncHandler(searchController.searchGlobal)
);

router.get('/github', asyncHandler(githubController.listAll));
router.delete('/github/:repoId', asyncHandler(githubController.remove));

router.get('/dashboard/metrics', asyncHandler(dashboardController.metrics));
router.get('/dashboard/activity', asyncHandler(dashboardController.activity));
router.patch('/dashboard/checklist/:itemId', asyncHandler(dashboardController.toggleChecklist));
router.get('/dashboard/notifications', asyncHandler(dashboardController.notifications));
router.post(
  '/dashboard/notifications/read',
  asyncHandler(dashboardController.markNotificationsRead)
);

router.get('/settings', asyncHandler(settingsController.get));
router.patch(
  '/settings',
  validateRequest({ body: settingsUpdateSchema }),
  asyncHandler(settingsController.update)
);

export default router;
