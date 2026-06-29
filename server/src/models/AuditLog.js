import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    formId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    requestId: String,
    ipAddress: String,
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
