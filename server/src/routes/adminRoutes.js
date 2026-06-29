import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/adminController.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const adminRoutes = Router();
adminRoutes.use(requireAuth, requireRoles('admin'));

adminRoutes.get('/users', asyncHandler(controller.users));
adminRoutes.patch(
  '/users/:userId/status',
  validate(z.object({ isActive: z.boolean() })),
  asyncHandler(controller.updateUser),
);
adminRoutes.patch(
  '/users/:userId/role',
  validate(z.object({ role: z.enum(['respondent', 'creator', 'admin']) })),
  asyncHandler(controller.updateUser),
);
adminRoutes.get('/forms', asyncHandler(controller.forms));
adminRoutes.patch(
  '/forms/:formId/status',
  validate(z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED']) })),
  asyncHandler(controller.updateForm),
);
adminRoutes.get('/audit-logs', asyncHandler(controller.audits));
adminRoutes.get('/statistics', asyncHandler(controller.statistics));
