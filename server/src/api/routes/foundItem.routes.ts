import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { foundItemController } from '../controllers/foundItem.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { requireDatabase } from '../middlewares/database.middleware.js';
import { optionalSingleImageUpload } from '../middlewares/upload.middleware.js';
import { validateBody, validateQuery } from '../middlewares/validate.middleware.js';
import {
  createFoundItemSchema,
  itemListQuerySchema,
  updateFoundItemSchema
} from '../validators/item.validator.js';

export const foundItemRouter = Router();
foundItemRouter.use(requireDatabase, requireAuth);

foundItemRouter.get('/', validateQuery(itemListQuerySchema), asyncHandler(foundItemController.list));
foundItemRouter.get('/:id', asyncHandler(foundItemController.getById));
foundItemRouter.post(
  '/',
  optionalSingleImageUpload('image'),
  validateBody(createFoundItemSchema),
  asyncHandler(foundItemController.create)
);
foundItemRouter.patch(
  '/:id',
  optionalSingleImageUpload('image'),
  validateBody(updateFoundItemSchema),
  asyncHandler(foundItemController.update)
);
foundItemRouter.delete('/:id', asyncHandler(foundItemController.remove));
