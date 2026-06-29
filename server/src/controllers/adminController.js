import * as adminService from '../services/adminService.js';
import { success } from '../utils/response.js';

export async function users(req, res) {
  const result = await adminService.listUsers(req.query);
  return success(res, result.items, 200, result.meta);
}
export async function updateUser(req, res) {
  return success(res, await adminService.updateUser(req.params.userId, req.body, req.user, req));
}
export async function forms(req, res) {
  const result = await adminService.listForms(req.query);
  return success(res, result.items, 200, result.meta);
}
export async function updateForm(req, res) {
  return success(
    res,
    await adminService.updateFormStatus(req.params.formId, req.body.status, req.user, req),
  );
}
export async function audits(req, res) {
  const result = await adminService.listAuditLogs(req.query);
  return success(res, result.items, 200, result.meta);
}
export async function statistics(req, res) {
  return success(res, await adminService.statistics());
}
