import { Router } from 'express';
import * as controller from '../controllers/authController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export const authRoutes = Router();

authRoutes.post('/register', validate(registerSchema), asyncHandler(controller.register));
authRoutes.post('/login', validate(loginSchema), asyncHandler(controller.login));
authRoutes.post('/refresh', asyncHandler(controller.refresh));
authRoutes.post('/logout', asyncHandler(controller.logout));
authRoutes.get('/me', requireAuth, asyncHandler(controller.me));
