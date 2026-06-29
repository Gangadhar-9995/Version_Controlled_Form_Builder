import mongoose from 'mongoose';
import { customAlphabet, nanoid } from 'nanoid';
import { Form } from '../models/Form.js';
import { FormVersion } from '../models/FormVersion.js';
import { Submission } from '../models/Submission.js';
import { FORM_STATUS, VERSION_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertFormAccess } from './accessService.js';
import { validateFormSchema } from './schemaService.js';
import { hashSchema } from '../utils/hashSchema.js';
import { compareVersions } from './versionComparisonService.js';
import { writeAudit } from './auditService.js';

const publicId = customAlphabet('23456789abcdefghjkmnpqrstuvwxyz', 12);
const emptySchema = (title) => ({
  sections: [
    {
      id: `section_${nanoid(10)}`,
      title: title || 'Untitled section',
      description: '',
      order: 1,
      conditionalLogic: null,
      fields: [],
    },
  ],
});

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

async function uniqueSlug(requested, title) {
  const base = slugify(requested || title) || `form-${nanoid(6).toLowerCase()}`;
  let candidate = base;
  let suffix = 1;
  while (await Form.exists({ slug: candidate })) candidate = `${base}-${suffix++}`;
  return candidate;
}

export async function createForm(input, user, request) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const [form] = await Form.create(
        [
          {
            title: input.title,
            description: input.description,
            publicId: publicId(),
            slug: await uniqueSlug(input.slug, input.title),
            ownerId: user.id,
            tags: input.tags,
          },
        ],
        { session },
      );
      const [version] = await FormVersion.create(
        [
          {
            formId: form.id,
            versionNumber: 1,
            title: form.title,
            description: form.description,
            formSchema: emptySchema(form.title),
            settingsSnapshot: form.settings.toObject(),
            createdBy: user.id,
          },
        ],
        { session },
      );
      await writeAudit({
        actorId: user.id,
        action: 'FORM_CREATED',
        resourceType: 'Form',
        resourceId: form.id,
        formId: form.id,
        metadata: { versionId: version.id },
        request,
        session,
      });
      result = { form, version };
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function listForms(user, query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const filter =
    user.role === 'admin'
      ? {}
      : { $or: [{ ownerId: user.id }, { 'collaborators.userId': user.id }] };
  if (query.status) filter.status = query.status;
  if (query.search) filter.$and = [{ title: { $regex: query.search, $options: 'i' } }];
  const [items, total] = await Promise.all([
    Form.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('activeVersionId', 'versionNumber status publishedAt'),
    Form.countDocuments(filter),
  ]);
  return { items, page, limit, total, pages: Math.ceil(total / limit) };
}

export async function getForm(formId, user, permission = 'VIEW') {
  const form = await Form.findById(formId);
  if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Form not found');
  assertFormAccess(form, user, permission);
  return form;
}

export async function updateForm(formId, input, user, request) {
  const form = await getForm(formId, user, 'MANAGE');
  const allowed = [
    'title',
    'description',
    'settings',
    'tags',
    'slug',
  ];
  for (const key of allowed) {
    if (input[key] !== undefined) form[key] = input[key];
  }
  await form.save();
  await writeAudit({
    actorId: user.id,
    action: 'FORM_UPDATED',
    resourceType: 'Form',
    resourceId: form.id,
    formId: form.id,
    request,
  });
  return form;
}

export async function listVersions(formId, user) {
  await getForm(formId, user);
  const versions = await FormVersion.find({ formId })
    .sort({ versionNumber: -1 })
    .populate('createdBy publishedBy', 'name email');
  const counts = await Submission.aggregate([
    { $match: { formId: new mongoose.Types.ObjectId(formId) } },
    { $group: { _id: '$formVersionId', count: { $sum: 1 } } },
  ]);
  const byVersion = new Map(counts.map((item) => [item._id.toString(), item.count]));
  return versions.map((version) => ({
    ...version.toObject(),
    submissionCount: byVersion.get(version.id) || 0,
  }));
}

export async function getVersion(formId, versionId, user) {
  await getForm(formId, user);
  const version = await FormVersion.findOne({ _id: versionId, formId });
  if (!version) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Form version not found');
  return version;
}

export async function updateDraft(formId, versionId, input, user, request) {
  await getForm(formId, user, 'EDIT');
  const patch = {};
  for (const key of ['title', 'description', 'settingsSnapshot', 'versionLabel', 'changeSummary']) {
    if (input[key] !== undefined) patch[key] = input[key];
  }
  if (input.schema !== undefined) patch.formSchema = input.schema;
  const version = await FormVersion.findOneAndUpdate(
    {
      _id: versionId,
      formId,
      status: VERSION_STATUS.DRAFT,
      revision: input.expectedRevision,
    },
    { $set: patch, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  );
  if (version) {
    await writeAudit({
      actorId: user.id,
      action: 'DRAFT_UPDATED',
      resourceType: 'FormVersion',
      resourceId: version.id,
      formId,
      metadata: { revision: version.revision },
      request,
    });
    return version;
  }
  const current = await FormVersion.findOne({ _id: versionId, formId });
  if (!current) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Form version not found');
  if (current.status !== VERSION_STATUS.DRAFT) {
    throw new ApiError(409, 'PUBLISHED_VERSION_IMMUTABLE', 'Published form versions cannot be modified');
  }
  throw new ApiError(
    409,
    'VERSION_CONFLICT',
    'This draft was modified in another session. Refresh and review the latest version.',
  );
}

export async function createVersion(formId, basedOnVersionId, user, request) {
  await getForm(formId, user, 'EDIT');
  const source = basedOnVersionId
    ? await FormVersion.findOne({ _id: basedOnVersionId, formId })
    : await FormVersion.findOne({ formId }).sort({ versionNumber: -1 });
  if (!source) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Source version not found');

  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      const claimed = await Form.findByIdAndUpdate(
        formId,
        { $inc: { latestVersionNumber: 1 } },
        { new: true, session },
      );
      const [version] = await FormVersion.create(
        [
          {
            formId,
            versionNumber: claimed.latestVersionNumber,
            title: source.title,
            description: source.description,
            formSchema: structuredClone(source.formSchema.toObject()),
            settingsSnapshot: structuredClone(source.settingsSnapshot),
            changeSummary: '',
            createdBy: user.id,
            basedOnVersionId: source.id,
            revision: 0,
          },
        ],
        { session },
      );
      await writeAudit({
        actorId: user.id,
        action: 'VERSION_CREATED',
        resourceType: 'FormVersion',
        resourceId: version.id,
        formId,
        metadata: { basedOnVersionId: source.id, versionNumber: version.versionNumber },
        request,
        session,
      });
      created = version;
    });
    return created;
  } finally {
    await session.endSession();
  }
}

export async function publishVersion(formId, versionId, user, request) {
  await getForm(formId, user, 'MANAGE');
  const session = await mongoose.startSession();
  try {
    let published;
    await session.withTransaction(async () => {
      const candidate = await FormVersion.findOne({
        _id: versionId,
        formId,
        status: VERSION_STATUS.DRAFT,
      }).session(session);
      if (!candidate) {
        const existing = await FormVersion.findOne({ _id: versionId, formId }).session(session);
        if (!existing) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Form version not found');
        throw new ApiError(409, 'VERSION_ALREADY_PUBLISHED', 'Only a draft version can be published');
      }
      validateFormSchema(candidate.formSchema);
      const schemaHash = hashSchema(candidate.formSchema.toObject());
      const updated = await FormVersion.findOneAndUpdate(
        { _id: versionId, status: VERSION_STATUS.DRAFT },
        {
          $set: {
            status: VERSION_STATUS.PUBLISHED,
            publishedAt: new Date(),
            publishedBy: user.id,
            schemaHash,
          },
        },
        { new: true, session },
      );
      if (!updated) throw new ApiError(409, 'VERSION_ALREADY_PUBLISHED', 'This version was already published');
      await FormVersion.updateMany(
        {
          formId,
          _id: { $ne: versionId },
          status: VERSION_STATUS.PUBLISHED,
        },
        { $set: { status: VERSION_STATUS.DEPRECATED } },
        { session },
      );
      await Form.updateOne(
        { _id: formId },
        { $set: { activeVersionId: versionId, status: FORM_STATUS.PUBLISHED } },
        { session },
      );
      await writeAudit({
        actorId: user.id,
        action: 'VERSION_PUBLISHED',
        resourceType: 'FormVersion',
        resourceId: versionId,
        formId,
        metadata: { versionNumber: updated.versionNumber, schemaHash },
        request,
        session,
      });
      published = updated;
    });
    return published;
  } finally {
    await session.endSession();
  }
}

export async function compareFormVersions(formId, fromId, toId, user) {
  await getForm(formId, user);
  const [from, to] = await Promise.all([
    FormVersion.findOne({ _id: fromId, formId }),
    FormVersion.findOne({ _id: toId, formId }),
  ]);
  if (!from || !to) throw new ApiError(404, 'VERSION_NOT_FOUND', 'One or both versions were not found');
  return compareVersions(
    { ...from.toObject(), schema: from.formSchema.toObject() },
    { ...to.toObject(), schema: to.formSchema.toObject() },
  );
}

export async function transitionForm(formId, action, user, request) {
  const form = await getForm(formId, user, 'MANAGE');
  if (action === 'unpublish') {
    form.status = FORM_STATUS.UNPUBLISHED;
    form.settings.acceptingResponses = false;
  } else if (action === 'archive') {
    form.status = FORM_STATUS.ARCHIVED;
    form.archivedAt = new Date();
    form.settings.acceptingResponses = false;
  }
  await form.save();
  await writeAudit({
    actorId: user.id,
    action: action === 'unpublish' ? 'FORM_UNPUBLISHED' : 'FORM_ARCHIVED',
    resourceType: 'Form',
    resourceId: form.id,
    formId: form.id,
    request,
  });
  return form;
}

export async function manageCollaborator(formId, input, user, request) {
  const form = await getForm(formId, user, 'MANAGE');
  const existing = form.collaborators.find((item) => item.userId.toString() === input.userId);
  if (existing) existing.permission = input.permission;
  else form.collaborators.push(input);
  await form.save();
  await writeAudit({
    actorId: user.id,
    action: existing ? 'COLLABORATOR_UPDATED' : 'COLLABORATOR_ADDED',
    resourceType: 'Form',
    resourceId: form.id,
    formId: form.id,
    metadata: input,
    request,
  });
  return form.collaborators;
}

export async function removeCollaborator(formId, collaboratorUserId, user, request) {
  const form = await getForm(formId, user, 'MANAGE');
  form.collaborators = form.collaborators.filter(
    (item) => item.userId.toString() !== collaboratorUserId,
  );
  await form.save();
  await writeAudit({
    actorId: user.id,
    action: 'COLLABORATOR_REMOVED',
    resourceType: 'Form',
    resourceId: form.id,
    formId: form.id,
    metadata: { userId: collaboratorUserId },
    request,
  });
  return form.collaborators;
}

export async function archiveVersion(formId, versionId, user, request) {
  const form = await getForm(formId, user, 'MANAGE');
  if (form.activeVersionId?.toString() === versionId) {
    throw new ApiError(409, 'ACTIVE_VERSION_CANNOT_BE_ARCHIVED', 'Unpublish or replace the active version first');
  }
  const submissionCount = await Submission.countDocuments({ formVersionId: versionId });
  if (submissionCount) {
    throw new ApiError(
      409,
      'VERSION_HAS_SUBMISSIONS',
      'A version referenced by submissions must remain readable',
    );
  }
  const archived = await FormVersion.findOneAndUpdate(
    { _id: versionId, formId, status: { $in: [VERSION_STATUS.DRAFT, VERSION_STATUS.DEPRECATED] } },
    { $set: { status: VERSION_STATUS.ARCHIVED } },
    { new: true },
  );
  if (!archived) throw new ApiError(404, 'VERSION_NOT_FOUND', 'Archivable version not found');
  await writeAudit({
    actorId: user.id,
    action: 'VERSION_ARCHIVED',
    resourceType: 'FormVersion',
    resourceId: archived.id,
    formId,
    request,
  });
  return archived;
}
