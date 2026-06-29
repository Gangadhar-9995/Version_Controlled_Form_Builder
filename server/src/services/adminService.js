import { User } from '../models/User.js';
import { Form } from '../models/Form.js';
import { FormVersion } from '../models/FormVersion.js';
import { Submission } from '../models/Submission.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApiError } from '../utils/ApiError.js';
import { writeAudit } from './auditService.js';

function pagination(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export async function listUsers(query) {
  const { page, limit, skip } = pagination(query);
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.search) {
    filter.$or = [
      { name: { $regex: query.search, $options: 'i' } },
      { email: { $regex: query.search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function updateUser(userId, patch, actor, request) {
  const allowed = {};
  if (patch.role !== undefined) allowed.role = patch.role;
  if (patch.isActive !== undefined) allowed.isActive = patch.isActive;
  const user = await User.findByIdAndUpdate(userId, { $set: allowed }, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  await writeAudit({
    actorId: actor.id,
    action: 'ADMIN_USER_UPDATED',
    resourceType: 'User',
    resourceId: user.id,
    metadata: allowed,
    request,
  });
  return user;
}

export async function listForms(query) {
  const { page, limit, skip } = pagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.title = { $regex: query.search, $options: 'i' };
  const [items, total] = await Promise.all([
    Form.find(filter)
      .populate('ownerId', 'name email')
      .populate('activeVersionId', 'versionNumber status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Form.countDocuments(filter),
  ]);
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function updateFormStatus(formId, status, actor, request) {
  const form = await Form.findByIdAndUpdate(
    formId,
    {
      $set: {
        status,
        ...(status === 'ARCHIVED' ? { archivedAt: new Date(), 'settings.acceptingResponses': false } : {}),
      },
    },
    { new: true, runValidators: true },
  );
  if (!form) throw new ApiError(404, 'FORM_NOT_FOUND', 'Form not found');
  await writeAudit({
    actorId: actor.id,
    action: 'ADMIN_FORM_STATUS_UPDATED',
    resourceType: 'Form',
    resourceId: form.id,
    formId: form.id,
    metadata: { status },
    request,
  });
  return form;
}

export async function listAuditLogs(query) {
  const { page, limit, skip } = pagination(query);
  const filter = {};
  if (query.formId) filter.formId = query.formId;
  if (query.action) filter.action = query.action;
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function statistics() {
  const [users, forms, versions, submissions, publishedForms] = await Promise.all([
    User.countDocuments(),
    Form.countDocuments(),
    FormVersion.countDocuments(),
    Submission.countDocuments(),
    Form.countDocuments({ status: 'PUBLISHED' }),
  ]);
  return { users, forms, versions, submissions, publishedForms };
}
