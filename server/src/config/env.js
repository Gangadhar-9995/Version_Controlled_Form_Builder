import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/formflow'),
  JWT_ACCESS_SECRET: z.string().min(16).default('development-access-secret-change-me'),
  JWT_REFRESH_SECRET: z.string().min(16).default('development-refresh-secret-change-me'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  FORM_SESSION_GRACE_PERIOD_MINUTES: z.coerce.number().default(60),
  AUTOSAVE_DEBOUNCE_MS: z.coerce.number().default(1500),
  MAX_FIELDS_PER_FORM: z.coerce.number().default(200),
  MAX_SECTIONS_PER_FORM: z.coerce.number().default(30),
  MAX_OPTIONS_PER_FIELD: z.coerce.number().default(100),
  MAX_SUBMISSION_SIZE_KB: z.coerce.number().default(512),
  UPLOAD_DIRECTORY: z.string().default('uploads'),
  MAX_FILE_SIZE_MB: z.coerce.number().default(5),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;
