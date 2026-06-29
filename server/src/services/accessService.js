import { ROLES } from '../constants/index.js';
import { ApiError } from '../utils/ApiError.js';

const levels = { VIEW: 1, EDIT: 2, MANAGE: 3 };

export function getFormPermission(form, user) {
  if (!user) return null;
  if (user.role === ROLES.ADMIN || form.ownerId.toString() === user.id) return 'MANAGE';
  return form.collaborators.find((item) => item.userId.toString() === user.id)?.permission || null;
}

export function assertFormAccess(form, user, required = 'VIEW') {
  const permission = getFormPermission(form, user);
  if (!permission || levels[permission] < levels[required]) {
    throw new ApiError(403, 'UNAUTHORIZED_FORM_ACCESS', 'You do not have permission for this form');
  }
  return permission;
}
