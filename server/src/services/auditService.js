import { AuditLog } from '../models/AuditLog.js';

export function writeAudit({
  actorId,
  action,
  resourceType,
  resourceId,
  formId,
  metadata = {},
  request,
  session,
}) {
  return AuditLog.create(
    [
      {
        actorId,
        action,
        resourceType,
        resourceId,
        formId,
        metadata,
        requestId: request?.id,
        ipAddress: request?.ip,
      },
    ],
    session ? { session } : undefined,
  );
}
