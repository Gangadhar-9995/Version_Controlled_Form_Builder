import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', `No route matches ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, _next) {
  let normalized = error;

  if (error.message === 'PUBLISHED_VERSION_IMMUTABLE') {
    normalized = new ApiError(
      409,
      'PUBLISHED_VERSION_IMMUTABLE',
      'Published form versions cannot be modified',
    );
  } else if (error instanceof ZodError) {
    normalized = new ApiError(400, 'INVALID_REQUEST', 'Request validation failed', error.issues);
  } else if (error instanceof mongoose.Error.ValidationError) {
    normalized = new ApiError(
      400,
      'DATABASE_VALIDATION_FAILED',
      'The supplied data is invalid',
      Object.values(error.errors).map((item) => item.message),
    );
  } else if (error?.code === 11000) {
    normalized = new ApiError(409, 'DUPLICATE_RESOURCE', 'A resource with these values already exists');
  } else if (!(error instanceof ApiError)) {
    normalized = new ApiError(500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred');
  }

  const statusCode = normalized.statusCode || 500;
  if (statusCode >= 500) {
    logger.error({ err: error, requestId: req.id }, 'Request failed');
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
      details: normalized.details || [],
      ...(normalized.code === 'FORM_VALIDATION_FAILED'
        ? { fieldErrors: normalized.details }
        : {}),
      ...(env.NODE_ENV !== 'production' && statusCode >= 500 ? { stack: error.stack } : {}),
    },
  });
}
