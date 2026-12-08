import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { lostItemController } from '../controllers/lostItem.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { optionalSingleImageUpload } from '../middlewares/upload.middleware.js';
import { validateBody, validateQuery } from '../middlewares/validate.middleware.js';
import {
  createLostItemSchema,
  itemListQuerySchema,
  updateLostItemSchema
} from '../validators/item.validator.js';

export const lostItemRouter = Router();
lostItemRouter.use(requireDatabase, requireAuth);

lostItemRouter.get('/', validateQuery(itemListQuerySchema), asyncHandler(lostItemController.list));
lostItemRouter.get('/:id', asyncHandler(lostItemController.getById));
lostItemRouter.post(
  '/',
  optionalSingleImageUpload('image'),
  validateBody(createLostItemSchema),
  asyncHandler(lostItemController.create)
);
lostItemRouter.patch(
  '/:id',
  optionalSingleImageUpload('image'),
  validateBody(updateLostItemSchema),
  asyncHandler(lostItemController.update)
);
lostItemRouter.delete('/:id', asyncHandler(lostItemController.remove));
