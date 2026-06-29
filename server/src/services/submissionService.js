import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { customAlphabet } from 'nanoid';
import { stringify } from 'csv-stringify/sync';
import { Form } from '../models/Form.js';
import { FormVersion } from '../models/FormVersion.js';
import { Submission } from '../models/Submission.js';
import { FORM_STATUS, SUBMISSION_STATUS, VERSION_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/ApiError.js';
import { hashToken } from '../utils/tokens.js';
import { validateSubmission } from './submissionValidationService.js';
import { getForm } from './formService.js';
import { writeAudit } from './auditService.js';

const reference = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 12);

function assertSubmissionWindow(form) {
  const now = new Date();
  if (form.status !== FORM_STATUS.PUBLISHED) {
    throw new ApiError(404, 'FORM_NOT_PUBLISHED', 'This form is not currently published');
  }
  if (!form.settings.acceptingResponses) {
    throw new ApiError(403, 'FORM_NOT_ACCEPTING_RESPONSES', 'This form is not accepting responses');
  }
  if (form.settings.submissionOpenAt && now < form.settings.submissionOpenAt) {
    throw new ApiError(403, 'FORM_SUBMISSION_NOT_OPEN', 'Submissions have not opened yet');
  }
  if (form.settings.submissionCloseAt && now > form.settings.submissionCloseAt) {
    throw new ApiError(410, 'FORM_SUBMISSION_CLOSED', 'Submissions are closed');
  }
}

export async function getPublicForm(slug, user) {
  const form = await Form.findOne({ $or: [{ slug }, { publicId: slug }] });
  if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Form not found');
  assertSubmissionWindow(form);
  if (form.settings.requireAuthentication && !user) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to complete this form');
  }
  const version = await FormVersion.findOne({
    _id: form.activeVersionId,
    formId: form.id,
    status: VERSION_STATUS.PUBLISHED,
  });
  if (!version) throw new ApiError(404, 'VERSION_NOT_FOUND', 'The active form version is unavailable');
  return {
    form: {
      id: form.id,
      publicId: form.publicId,
      slug: form.slug,
      title: version.title,
      description: version.description,
      settings: form.settings,
    },
    version: {
      id: version.id,
      versionNumber: version.versionNumber,
      schema: version.formSchema,
      schemaHash: version.schemaHash,
      publishedAt: version.publishedAt,
    },
    openedAt: new Date(),
  };
}

function dedupeKeyFor(form, user, respondentEmail) {
  if (!form.settings.oneResponsePerUser) return null;
  const identity = user?.id || respondentEmail?.toLowerCase();
  if (!identity) {
    throw new ApiError(
      400,
      'RESPONDENT_IDENTITY_REQUIRED',
      'An authenticated account or email is required for one-response forms',
    );
  }
  return crypto.createHash('sha256').update(`${form.id}:${identity}`).digest('hex');
}

async function resolveSubmittedVersion(form, versionId, openedAt) {
  const version = await FormVersion.findOne({ _id: versionId, formId: form.id });
  if (!version || ![VERSION_STATUS.PUBLISHED, VERSION_STATUS.DEPRECATED].includes(version.status)) {
    throw new ApiError(404, 'VERSION_NOT_FOUND', 'The submitted form version is unavailable');
  }
  if (form.activeVersionId?.toString() !== version.id) {
    const graceMinutes = form.settings.oldVersionGracePeriodMinutes ?? 60;
    const activeVersion = await FormVersion.findById(form.activeVersionId).select('publishedAt');
    const validOpenedAt = openedAt && activeVersion?.publishedAt && openedAt <= activeVersion.publishedAt;
    const graceEnds = new Date((openedAt || new Date(0)).getTime() + graceMinutes * 60_000);
    if (!validOpenedAt || new Date() > graceEnds) {
      throw new ApiError(410, 'FORM_VERSION_EXPIRED', 'This form session has expired. Reload the form.');
    }
  }
  return version;
}

export async function createSubmission(slug, input, user, request) {
  const form = await Form.findOne({ $or: [{ slug }, { publicId: slug }] });
  if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Form not found');
  assertSubmissionWindow(form);
  if (form.settings.requireAuthentication && !user) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to submit this form');
  }
  const version = await resolveSubmittedVersion(form, input.formVersionId, input.openedAt);
  const answers = validateSubmission(version.formSchema, input.answers);
  const editToken = form.settings.allowResponseEditing ? crypto.randomBytes(32).toString('hex') : null;
  const dedupeKey = dedupeKeyFor(form, user, input.respondentEmail);

  try {
    const submission = await Submission.create({
      formId: form.id,
      formVersionId: version.id,
      formVersionNumber: version.versionNumber,
      submissionReference: reference(),
      respondentId: user?.id,
      respondentEmail: input.respondentEmail || user?.email,
      answers,
      status: SUBMISSION_STATUS.SUBMITTED,
      submittedAt: new Date(),
      source: input.source,
      metadata: {
        ...input.metadata,
        userAgent: request.get('user-agent'),
        ipAddress: request.ip,
      },
      schemaHash: version.schemaHash,
      editTokenHash: editToken ? hashToken(editToken) : undefined,
      dedupeKey,
    });
    await writeAudit({
      actorId: user?.id,
      action: 'SUBMISSION_CREATED',
      resourceType: 'Submission',
      resourceId: submission.id,
      formId: form.id,
      metadata: { versionNumber: version.versionNumber },
      request,
    });
    return {
      submissionReference: submission.submissionReference,
      submittedAt: submission.submittedAt,
      formVersionNumber: submission.formVersionNumber,
      confirmationMessage: form.settings.confirmationMessage,
      editToken,
    };
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.dedupeKey) {
      throw new ApiError(409, 'DUPLICATE_RESPONSE', 'Only one response is allowed for this form');
    }
    throw error;
  }
}

export async function saveDraftSubmission(slug, input, user) {
  const form = await Form.findOne({ $or: [{ slug }, { publicId: slug }] });
  if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Form not found');
  if (!form.settings.saveDraftEnabled) {
    throw new ApiError(403, 'DRAFT_SAVING_DISABLED', 'Draft saving is disabled for this form');
  }
  assertSubmissionWindow(form);
  const version = await resolveSubmittedVersion(form, input.formVersionId, input.openedAt);
  const answers = (input.answers || []).map((answer) => ({
    fieldId: answer.fieldId,
    fieldType: 'draft',
    fieldLabelSnapshot: answer.fieldId,
    value: answer.value,
    displayValue: answer.value,
    answeredAt: new Date(),
  }));
  const editToken = crypto.randomBytes(32).toString('hex');
  const submission = await Submission.create({
    formId: form.id,
    formVersionId: version.id,
    formVersionNumber: version.versionNumber,
    submissionReference: reference(),
    respondentId: user?.id,
    respondentEmail: input.respondentEmail || user?.email,
    answers,
    status: SUBMISSION_STATUS.IN_PROGRESS,
    lastSavedAt: new Date(),
    source: input.source,
    metadata: input.metadata,
    schemaHash: version.schemaHash,
    editTokenHash: hashToken(editToken),
  });
  return { submissionReference: submission.submissionReference, editToken, lastSavedAt: submission.lastSavedAt };
}

export async function getConfirmation(submissionReference) {
  const submission = await Submission.findOne({ submissionReference }).select(
    'submissionReference submittedAt formVersionNumber status formId',
  );
  if (!submission) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  const form = await Form.findById(submission.formId).select('title settings.confirmationMessage');
  return { submission, form };
}

export async function listSubmissions(formId, user, query) {
  await getForm(formId, user);
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const filter = { formId };
  if (query.versionId) filter.formVersionId = query.versionId;
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }
  if (query.search) {
    filter.$or = [
      { submissionReference: { $regex: query.search, $options: 'i' } },
      { respondentEmail: { $regex: query.search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    Submission.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Submission.countDocuments(filter),
  ]);
  return { items, page, limit, total, pages: Math.ceil(total / limit) };
}

export async function getSubmission(formId, submissionId, user) {
  await getForm(formId, user);
  const submission = await Submission.findOne({ _id: submissionId, formId });
  if (!submission) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  return submission;
}

export async function editSubmission(submissionId, input, editToken, user, request) {
  const submission = await Submission.findById(submissionId).select('+editTokenHash');
  if (!submission) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  const form = await Form.findById(submission.formId);
  const ownsResponse = user && submission.respondentId?.toString() === user.id;
  if (!ownsResponse && (!editToken || hashToken(editToken) !== submission.editTokenHash)) {
    throw new ApiError(403, 'RESPONSE_EDIT_NOT_ALLOWED', 'A valid edit token is required');
  }
  if (!form.settings.allowResponseEditing) {
    throw new ApiError(403, 'RESPONSE_EDIT_NOT_ALLOWED', 'Response editing is disabled');
  }
  if (form.settings.responseEditDeadline && new Date() > form.settings.responseEditDeadline) {
    throw new ApiError(410, 'RESPONSE_EDIT_DEADLINE_PASSED', 'The response editing deadline has passed');
  }
  const version = await FormVersion.findById(submission.formVersionId);
  submission.answers = validateSubmission(version.formSchema, input.answers);
  submission.status = SUBMISSION_STATUS.UPDATED;
  await submission.save();
  await writeAudit({
    actorId: user?.id,
    action: 'SUBMISSION_UPDATED',
    resourceType: 'Submission',
    resourceId: submission.id,
    formId: form.id,
    request,
  });
  return submission;
}

export async function withdrawSubmission(submissionId, editToken, user, request) {
  const submission = await Submission.findById(submissionId).select('+editTokenHash');
  if (!submission) throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  const form = await Form.findById(submission.formId);
  const canManage =
    user &&
    (form.ownerId.toString() === user.id ||
      user.role === 'admin' ||
      submission.respondentId?.toString() === user.id);
  if (!canManage && (!editToken || hashToken(editToken) !== submission.editTokenHash)) {
    throw new ApiError(403, 'RESPONSE_EDIT_NOT_ALLOWED', 'A valid edit token is required');
  }
  submission.status = SUBMISSION_STATUS.WITHDRAWN;
  await submission.save();
  await writeAudit({
    actorId: user?.id,
    action: 'SUBMISSION_WITHDRAWN',
    resourceType: 'Submission',
    resourceId: submission.id,
    formId: form.id,
    request,
  });
  return submission;
}

export async function exportSubmissions(formId, versionId, user) {
  await getForm(formId, user);
  if (!versionId) {
    throw new ApiError(400, 'VERSION_REQUIRED', 'Choose a form version for a compatible CSV export');
  }
  const version = await FormVersion.findOne({ _id: versionId, formId });
  if (!version) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Form version not found');
  const submissions = await Submission.find({
    formId,
    formVersionId: versionId,
    status: { $ne: SUBMISSION_STATUS.WITHDRAWN },
  }).lean();
  const fields = (version.formSchema.sections || []).flatMap((section) => section.fields || []);
  const columns = [
    'submissionReference',
    'versionNumber',
    'submittedAt',
    'respondentEmail',
    ...fields.map((field) => field.id),
  ];
  const records = submissions.map((submission) => {
    const answers = new Map(submission.answers.map((answer) => [answer.fieldId, answer.displayValue]));
    return {
      submissionReference: submission.submissionReference,
      versionNumber: submission.formVersionNumber,
      submittedAt: submission.submittedAt?.toISOString(),
      respondentEmail: submission.respondentEmail || '',
      ...Object.fromEntries(
        fields.map((field) => [
          field.id,
          Array.isArray(answers.get(field.id))
            ? answers.get(field.id).join('; ')
            : (answers.get(field.id) ?? ''),
        ]),
      ),
    };
  });
  return stringify(records, { header: true, columns });
}

export async function getStatistics(formId, user) {
  await getForm(formId, user);
  const objectId = new mongoose.Types.ObjectId(formId);
  const [summary, byVersion, byDate] = await Promise.all([
    Submission.aggregate([
      { $match: { formId: objectId } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $in: ['$status', ['SUBMITTED', 'UPDATED']] }, 1, 0] },
          },
          drafts: { $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] } },
        },
      },
    ]),
    Submission.aggregate([
      { $match: { formId: objectId } },
      { $group: { _id: '$formVersionNumber', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Submission.aggregate([
      { $match: { formId: objectId, submittedAt: { $ne: null } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$submittedAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const totals = summary[0] || { total: 0, completed: 0, drafts: 0 };
  return {
    ...totals,
    completionRate: totals.total ? Math.round((totals.completed / totals.total) * 100) : 0,
    responsesByVersion: byVersion.map((item) => ({ versionNumber: item._id, count: item.count })),
    responsesByDate: byDate.map((item) => ({ date: item._id, count: item.count })),
  };
}
