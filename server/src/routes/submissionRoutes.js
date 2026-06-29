import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import * as controller from '../controllers/submissionController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const submissionRoutes = Router();
submissionRoutes.use(optionalAuth);
submissionRoutes.patch('/:submissionId', asyncHandler(controller.update));
submissionRoutes.post('/:submissionId/withdraw', asyncHandler(controller.withdraw));
