import { Router } from 'express';
import { conversationController } from '../controllers/conversationController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { askMessageSchema, conversationUpdateSchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(conversationController.listAll));
router.get('/:id', asyncHandler(conversationController.getById));
router.patch(
  '/:id',
  validateRequest({ body: conversationUpdateSchema }),
  asyncHandler(conversationController.rename)
);
router.delete('/:id', asyncHandler(conversationController.remove));
router.delete('/:id/messages', asyncHandler(conversationController.clearMessages));
router.get('/:id/messages', asyncHandler(conversationController.listMessages));
router.post(
  '/:id/messages',
  aiRateLimiter,
  validateRequest({ body: askMessageSchema }),
  asyncHandler(conversationController.postMessage)
);
router.post(
  '/:id/regenerate',
  aiRateLimiter,
  asyncHandler(conversationController.regenerate)
);

export default router;
