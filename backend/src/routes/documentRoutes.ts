import { Router } from 'express';
import { documentController } from '../controllers/documentController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(documentController.listAll));
router.get('/:id', asyncHandler(documentController.getById));
router.get('/:id/download', asyncHandler(documentController.download));
router.delete('/:id', asyncHandler(documentController.remove));
router.post('/:id/reprocess', asyncHandler(documentController.reprocess));
router.get('/:id/status', asyncHandler(documentController.getStatus));

export default router;
