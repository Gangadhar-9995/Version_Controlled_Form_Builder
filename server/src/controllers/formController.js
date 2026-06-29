import * as formService from '../services/formService.js';
import { success } from '../utils/response.js';

export async function create(req, res) {
  return success(res, await formService.createForm(req.body, req.user, req), 201);
}
export async function list(req, res) {
  const result = await formService.listForms(req.user, req.query);
  return success(res, result.items, 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
    pages: result.pages,
  });
}
export async function get(req, res) {
  return success(res, await formService.getForm(req.params.formId, req.user));
}
export async function update(req, res) {
  return success(res, await formService.updateForm(req.params.formId, req.body, req.user, req));
}
export async function versions(req, res) {
  return success(res, await formService.listVersions(req.params.formId, req.user));
}
export async function version(req, res) {
  return success(res, await formService.getVersion(req.params.formId, req.params.versionId, req.user));
}
export async function updateDraft(req, res) {
  return success(
    res,
    await formService.updateDraft(req.params.formId, req.params.versionId, req.body, req.user, req),
  );
}
export async function createVersion(req, res) {
  return success(
    res,
    await formService.createVersion(req.params.formId, req.body.basedOnVersionId, req.user, req),
    201,
  );
}
export async function publish(req, res) {
  return success(
    res,
    await formService.publishVersion(req.params.formId, req.params.versionId, req.user, req),
  );
}
export async function compare(req, res) {
  return success(
    res,
    await formService.compareFormVersions(
      req.params.formId,
      req.query.from,
      req.query.to,
      req.user,
    ),
  );
}
export async function unpublish(req, res) {
  return success(res, await formService.transitionForm(req.params.formId, 'unpublish', req.user, req));
}
export async function archive(req, res) {
  return success(res, await formService.transitionForm(req.params.formId, 'archive', req.user, req));
}
export async function remove(req, res) {
  return success(res, await formService.transitionForm(req.params.formId, 'archive', req.user, req));
}
export async function collaborators(req, res) {
  const form = await formService.getForm(req.params.formId, req.user);
  return success(res, form.collaborators);
}
export async function addCollaborator(req, res) {
  return success(
    res,
    await formService.manageCollaborator(req.params.formId, req.body, req.user, req),
    201,
  );
}
export async function updateCollaborator(req, res) {
  return success(
    res,
    await formService.manageCollaborator(
      req.params.formId,
      { userId: req.params.userId, permission: req.body.permission },
      req.user,
      req,
    ),
  );
}
export async function removeCollaborator(req, res) {
  return success(
    res,
    await formService.removeCollaborator(req.params.formId, req.params.userId, req.user, req),
  );
}
export async function archiveVersion(req, res) {
  return success(
    res,
    await formService.archiveVersion(req.params.formId, req.params.versionId, req.user, req),
  );
}
