import mongoose from 'mongoose';
import { FIELD_TYPES, VERSION_STATUS } from '../constants/index.js';

const conditionSchema = new mongoose.Schema(
  {
    sourceFieldId: { type: String, required: true },
    operator: { type: String, required: true },
    value: mongoose.Schema.Types.Mixed,
  },
  { _id: false },
);

const conditionalLogicSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['SHOW', 'HIDE', 'REQUIRE'], required: true },
    logicType: { type: String, enum: ['ALL', 'ANY'], default: 'ALL' },
    conditions: [conditionSchema],
  },
  { _id: false },
);

const optionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    value: { type: String, required: true },
    order: { type: Number, required: true },
    description: String,
  },
  { _id: false },
);

const fieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: FIELD_TYPES, required: true },
    label: { type: String, required: true },
    description: { type: String, default: '' },
    placeholder: { type: String, default: '' },
    order: { type: Number, required: true },
    required: { type: Boolean, default: false },
    defaultValue: mongoose.Schema.Types.Mixed,
    validation: { type: mongoose.Schema.Types.Mixed, default: {} },
    options: { type: [optionSchema], default: [] },
    conditionalLogic: { type: conditionalLogicSchema, default: null },
    width: { type: String, enum: ['full', 'half', 'third'], default: 'full' },
    hidden: { type: Boolean, default: false },
    readOnly: { type: Boolean, default: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false },
);

const sectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    order: { type: Number, required: true },
    conditionalLogic: { type: conditionalLogicSchema, default: null },
    collapsed: { type: Boolean, default: false },
    fields: { type: [fieldSchema], default: [] },
  },
  { _id: false },
);

const storedFormSchema = new mongoose.Schema(
  {
    sections: { type: [sectionSchema], default: [] },
  },
  { _id: false },
);

const formVersionSchema = new mongoose.Schema(
  {
    formId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', required: true, index: true },
    versionNumber: { type: Number, required: true },
    versionLabel: { type: String, default: '' },
    status: {
      type: String,
      enum: Object.values(VERSION_STATUS),
      default: VERSION_STATUS.DRAFT,
      index: true,
    },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    formSchema: { type: storedFormSchema, required: true, default: () => ({ sections: [] }) },
    settingsSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    changeSummary: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    basedOnVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FormVersion', default: null },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: Date,
    unpublishedAt: Date,
    schemaHash: String,
    revision: { type: Number, default: 0 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

formVersionSchema.index({ formId: 1, versionNumber: 1 }, { unique: true });

const protectedPaths = [
  'title',
  'description',
  'formSchema',
  'settingsSnapshot',
  'versionLabel',
  'changeSummary',
];

formVersionSchema.pre('save', function rejectPublishedMutation(next) {
  if (
    !this.isNew &&
    this.status !== VERSION_STATUS.DRAFT &&
    protectedPaths.some((path) => this.isModified(path))
  ) {
    return next(new Error('PUBLISHED_VERSION_IMMUTABLE'));
  }
  return next();
});

for (const operation of ['findOneAndUpdate', 'updateOne']) {
  formVersionSchema.pre(operation, async function rejectPublishedUpdate(next) {
    const update = this.getUpdate() || {};
    const changed = new Set([
      ...Object.keys(update),
      ...Object.keys(update.$set || {}),
      ...Object.keys(update.$unset || {}),
    ]);
    if (!protectedPaths.some((path) => [...changed].some((key) => key === path || key.startsWith(`${path}.`)))) {
      return next();
    }
    const existing = await this.model.findOne(this.getQuery()).select('status');
    if (existing && existing.status !== VERSION_STATUS.DRAFT) {
      return next(new Error('PUBLISHED_VERSION_IMMUTABLE'));
    }
    return next();
  });
}

formVersionSchema.set('toJSON', {
  transform(_doc, value) {
    value.schema = value.formSchema;
    delete value.formSchema;
    delete value.__v;
    return value;
  },
});

export const FormVersion = mongoose.model('FormVersion', formVersionSchema);
