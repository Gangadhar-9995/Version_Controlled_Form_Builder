import mongoose from 'mongoose';
import { SUBMISSION_STATUS } from '../constants/index.js';

const answerSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    fieldType: { type: String, required: true },
    fieldLabelSnapshot: { type: String, required: true },
    value: mongoose.Schema.Types.Mixed,
    displayValue: mongoose.Schema.Types.Mixed,
    answeredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const submissionSchema = new mongoose.Schema(
  {
    formId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', required: true, index: true },
    formVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FormVersion',
      required: true,
      index: true,
    },
    formVersionNumber: { type: Number, required: true },
    submissionReference: { type: String, required: true, unique: true, index: true },
    respondentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    respondentEmail: { type: String, lowercase: true, trim: true, index: true },
    answers: { type: [answerSchema], default: [] },
    status: {
      type: String,
      enum: Object.values(SUBMISSION_STATUS),
      default: SUBMISSION_STATUS.SUBMITTED,
      index: true,
    },
    submittedAt: Date,
    lastSavedAt: Date,
    source: { type: String, default: 'web' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    schemaHash: { type: String, required: true },
    editTokenHash: { type: String, select: false },
    dedupeKey: { type: String, default: null },
  },
  { timestamps: true },
);

submissionSchema.index({ submittedAt: -1 });
submissionSchema.index(
  { formId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);

export const Submission = mongoose.model('Submission', submissionSchema);
