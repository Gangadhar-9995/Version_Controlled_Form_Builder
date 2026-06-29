import * as submissionService from '../services/submissionService.js';
import { success } from '../utils/response.js';

export async function publicForm(req, res) {
  return success(res, await submissionService.getPublicForm(req.params.slug, req.user));
}
export async function submit(req, res) {
  return success(
    res,
    await submissionService.createSubmission(req.params.slug, req.body, req.user, req),
    201,
  );
}
export async function saveDraft(req, res) {
  return success(
    res,
    await submissionService.saveDraftSubmission(req.params.slug, req.body, req.user),
    201,
  );
}
export async function confirmation(req, res) {
  return success(res, await submissionService.getConfirmation(req.params.reference));
}
export async function list(req, res) {
  const result = await submissionService.listSubmissions(req.params.formId, req.user, req.query);
  return success(res, result.items, 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
    pages: result.pages,
  });
}
export async function get(req, res) {
  return success(
    res,
    await submissionService.getSubmission(req.params.formId, req.params.submissionId, req.user),
  );
}
export async function update(req, res) {
  return success(
    res,
    await submissionService.editSubmission(
      req.params.submissionId,
      req.body,
      req.get('x-edit-token'),
      req.user,
      req,
    ),
  );
}
export async function withdraw(req, res) {
  return success(
    res,
    await submissionService.withdrawSubmission(
      req.params.submissionId,
      req.get('x-edit-token'),
      req.user,
      req,
    ),
  );
}
export async function exportCsv(req, res) {
  const csv = await submissionService.exportSubmissions(
    req.params.formId,
    req.query.versionId,
    req.user,
  );
  res.attachment(`formflow-${req.params.formId}-${req.query.versionId}.csv`);
  return res.type('text/csv').send(csv);
}
export async function statistics(req, res) {
  return success(res, await submissionService.getStatistics(req.params.formId, req.user));
}
