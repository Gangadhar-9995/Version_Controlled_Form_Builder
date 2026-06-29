import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { nanoid } from 'nanoid';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { authRoutes } from './routes/authRoutes.js';
import { formRoutes } from './routes/formRoutes.js';
import { publicRoutes } from './routes/publicRoutes.js';
import { submissionRoutes } from './routes/submissionRoutes.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

export const app = express();

app.disable('x-powered-by');
app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = req.headers['x-request-id'] || nanoid();
      res.setHeader('x-request-id', id);
      return id;
    },
  }),
);
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL.split(',').map((value) => value.trim()),
    credentials: true,
  }),
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.NODE_ENV === 'test' ? 10_000 : 500,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }),
);
app.use(express.json({ limit: `${env.MAX_SUBMISSION_SIZE_KB}kb` }));
app.use(express.urlencoded({ extended: false, limit: `${env.MAX_SUBMISSION_SIZE_KB}kb` }));
app.use(cookieParser());
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    mongoSanitize.sanitize(req.body, { replaceWith: '_' });
  }
  next();
});

app.get('/api/v1/health', (_req, res) =>
  res.json({ success: true, data: { status: 'ok', timestamp: new Date().toISOString() } }),
);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/forms', formRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/submissions', submissionRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use(notFound);
app.use(errorHandler);
