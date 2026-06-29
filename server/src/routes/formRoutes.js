import { Router } from 'express';
import { z } from 'zod';
import * as forms from '../controllers/formController.js';
import * as submissions from '../controllers/submissionController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createFormSchema, draftUpdateSchema } from '../validators/schemas.js';

export const formRoutes = Router();
formRoutes.use(requireAuth);

formRoutes.post('/', validate(createFormSchema), asyncHandler(forms.create));
formRoutes.get('/', asyncHandler(forms.list));
formRoutes.get('/:formId', asyncHandler(forms.get));
formRoutes.patch('/:formId', asyncHandler(forms.update));
formRoutes.post('/:formId/archive', asyncHandler(forms.archive));
formRoutes.post('/:formId/unpublish', asyncHandler(forms.unpublish));
formRoutes.delete('/:formId', asyncHandler(forms.remove));

formRoutes.get('/:formId/versions', asyncHandler(forms.versions));
formRoutes.get('/:formId/versions/compare', asyncHandler(forms.compare));
formRoutes.post(
  '/:formId/versions',
  validate(z.object({ basedOnVersionId: z.string().optional() })),
  asyncHandler(forms.createVersion),
);
formRoutes.get('/:formId/versions/:versionId', asyncHandler(forms.version));
formRoutes.patch(
  '/:formId/versions/:versionId',
  validate(draftUpdateSchema),
  asyncHandler(forms.updateDraft),
);
formRoutes.post('/:formId/versions/:versionId/publish', asyncHandler(forms.publish));
formRoutes.post('/:formId/versions/:versionId/archive', asyncHandler(forms.archiveVersion));

formRoutes.get('/:formId/submissions', asyncHandler(submissions.list));
formRoutes.get('/:formId/submissions/export', asyncHandler(submissions.exportCsv));
formRoutes.get('/:formId/submissions/statistics', asyncHandler(submissions.statistics));
formRoutes.get('/:formId/submissions/:submissionId', asyncHandler(submissions.get));

formRoutes.get('/:formId/collaborators', asyncHandler(forms.collaborators));
formRoutes.post(
  '/:formId/collaborators',
  validate(
    z.object({
      userId: z.string().min(1),
      permission: z.enum(['VIEW', 'EDIT', 'MANAGE']).default('VIEW'),
    }),
  ),
  asyncHandler(forms.addCollaborator),
);
formRoutes.patch(
  '/:formId/collaborators/:userId',
  validate(z.object({ permission: z.enum(['VIEW', 'EDIT', 'MANAGE']) })),
  asyncHandler(forms.updateCollaborator),
);
formRoutes.delete('/:formId/collaborators/:userId', asyncHandler(forms.removeCollaborator));
