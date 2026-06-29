import { Router } from 'express';
import * as controller from '../controllers/submissionController.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { submissionSchema } from '../validators/schemas.js';

export const publicRoutes = Router();
publicRoutes.use(optionalAuth);

publicRoutes.get('/forms/:slug', asyncHandler(controller.publicForm));
publicRoutes.post('/forms/:slug/submissions', validate(submissionSchema), asyncHandler(controller.submit));
publicRoutes.post('/forms/:slug/drafts', validate(submissionSchema), asyncHandler(controller.saveDraft));
publicRoutes.get('/submissions/:reference/confirmation', asyncHandler(controller.confirmation));
