import { Router } from 'express';
import { conversationController } from '../controllers/conversationController.js';
import { documentController } from '../controllers/documentController.js';
import { projectController } from '../controllers/projectController.js';
import { githubController, searchController } from '../controllers/workspaceController.js';
import { requireAuth } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  conversationCreateSchema,
  githubConnectSchema,
  projectCreateSchema,
  projectUpdateSchema,
  searchSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(projectController.list));
router.post('/', validateRequest({ body: projectCreateSchema }), asyncHandler(projectController.create));
router.get('/:id', asyncHandler(projectController.getById));
router.patch(
  '/:id',
  validateRequest({ body: projectUpdateSchema }),
  asyncHandler(projectController.update)
);
router.delete('/:id', asyncHandler(projectController.remove));

// Project-scoped documents
router.get('/:id/documents', asyncHandler(documentController.listByProject));
router.post(
  '/:id/documents',
  uploadMiddleware.single('file'),
  asyncHandler(documentController.uploadToProject)
);

// Project-scoped conversations
router.get('/:id/conversations', asyncHandler(conversationController.listByProject));
router.post(
  '/:id/conversations',
  validateRequest({ body: conversationCreateSchema }),
  asyncHandler(conversationController.createInProject)
);

// Project-scoped search
router.post(
  '/:id/search',
  aiRateLimiter,
  validateRequest({ body: searchSchema }),
  asyncHandler(searchController.searchProject)
);

// Project-scoped GitHub ingestion
router.get('/:id/github', asyncHandler(githubController.listByProject));
router.post(
  '/:id/github',
  validateRequest({ body: githubConnectSchema }),
  asyncHandler(githubController.connect)
);
router.post('/:id/github/sync', aiRateLimiter, asyncHandler(githubController.sync));

export default router;
