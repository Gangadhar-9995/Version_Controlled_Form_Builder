import mongoose from 'mongoose';
import { FORM_STATUS } from '../constants/index.js';

const settingsSchema = new mongoose.Schema(
  {
    requireAuthentication: { type: Boolean, default: false },
    allowAnonymousResponses: { type: Boolean, default: true },
    allowMultipleResponses: { type: Boolean, default: true },
    oneResponsePerUser: { type: Boolean, default: false },
    allowResponseEditing: { type: Boolean, default: false },
    responseEditDeadline: Date,
    collectEmail: { type: Boolean, default: false },
    showProgressBar: { type: Boolean, default: true },
    shuffleQuestions: { type: Boolean, default: false },
    showConfirmationMessage: { type: Boolean, default: true },
    confirmationMessage: { type: String, default: 'Thank you. Your response has been recorded.' },
    redirectUrl: String,
    acceptingResponses: { type: Boolean, default: true },
    submissionOpenAt: Date,
    submissionCloseAt: Date,
    saveDraftEnabled: { type: Boolean, default: false },
    captchaEnabled: { type: Boolean, default: false },
    notificationEmails: [{ type: String, lowercase: true }],
    oldVersionGracePeriodMinutes: { type: Number, default: 60, min: 0 },
  },
  { _id: false },
);

const collaboratorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    permission: { type: String, enum: ['VIEW', 'EDIT', 'MANAGE'], default: 'VIEW' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const formSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 2000 },
    publicId: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: Object.values(FORM_STATUS),
      default: FORM_STATUS.DRAFT,
      index: true,
    },
    activeVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FormVersion', default: null },
    latestVersionNumber: { type: Number, default: 1, min: 1 },
    settings: { type: settingsSchema, default: () => ({}) },
    tags: [{ type: String, trim: true, lowercase: true }],
    collaborators: [collaboratorSchema],
    archivedAt: Date,
  },
  { timestamps: true },
);

formSchema.index({ tags: 1 });
formSchema.index({ createdAt: -1 });

export const Form = mongoose.model('Form', formSchema);
