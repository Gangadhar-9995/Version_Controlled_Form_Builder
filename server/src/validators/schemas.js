import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const createFormSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(''),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export const draftUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  schema: z.object({ sections: z.array(z.unknown()) }).optional(),
  settingsSnapshot: z.record(z.unknown()).optional(),
  versionLabel: z.string().max(100).optional(),
  changeSummary: z.string().max(500).optional(),
  expectedRevision: z.number().int().min(0),
});

export const submissionSchema = z.object({
  formVersionId: z.string().min(1),
  answers: z
    .array(
      z.object({
        fieldId: z.string().min(1),
        value: z.unknown(),
      }),
    )
    .max(500),
  respondentEmail: z.string().email().optional(),
  openedAt: z.coerce.date().optional(),
  source: z.string().max(40).default('web'),
  metadata: z.record(z.unknown()).optional(),
});
