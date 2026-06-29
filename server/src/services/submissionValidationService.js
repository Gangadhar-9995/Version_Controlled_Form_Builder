import { ApiError } from '../utils/ApiError.js';
import { flattenFields } from './schemaService.js';
import { evaluateLogic, getFieldState } from './conditionalLogicService.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const urlPattern = /^https?:\/\/[^\s]+$/i;
const phonePattern = /^[+]?[\d\s().-]{7,25}$/;
const isBlank = (value) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

function validateText(field, value) {
  const rules = field.validation || {};
  if (typeof value !== 'string') return 'Enter text';
  if (rules.minLength !== undefined && value.length < rules.minLength) return `Use at least ${rules.minLength} characters`;
  if (rules.maxLength !== undefined && value.length > rules.maxLength) return `Use at most ${rules.maxLength} characters`;
  if (rules.exactLength !== undefined && value.length !== rules.exactLength) return `Use exactly ${rules.exactLength} characters`;
  if (rules.startsWith && !value.startsWith(rules.startsWith)) return `Must start with ${rules.startsWith}`;
  if (rules.endsWith && !value.endsWith(rules.endsWith)) return `Must end with ${rules.endsWith}`;
  if (rules.contains && !value.includes(rules.contains)) return `Must contain ${rules.contains}`;
  if (rules.pattern && !new RegExp(rules.pattern).test(value)) return rules.customMessage || 'Invalid format';
  return null;
}

function validateField(field, value) {
  const rules = field.validation || {};
  if (isBlank(value)) return null;
  let error;

  if (['shortText', 'longText', 'paragraph', 'sectionHeading'].includes(field.type)) {
    error = validateText(field, value);
  } else if (field.type === 'email') {
    if (typeof value !== 'string' || !emailPattern.test(value)) error = 'Enter a valid email address';
    const domain = String(value).split('@')[1]?.toLowerCase();
    if (!error && rules.allowedDomains?.length && !rules.allowedDomains.map((item) => item.toLowerCase()).includes(domain)) {
      error = 'This email domain is not allowed';
    }
    if (!error && rules.blockedDomains?.map((item) => item.toLowerCase()).includes(domain)) {
      error = 'This email domain is blocked';
    }
  } else if (field.type === 'url' && (typeof value !== 'string' || !urlPattern.test(value))) {
    error = 'Enter a valid URL beginning with http:// or https://';
  } else if (field.type === 'phone' && (typeof value !== 'string' || !phonePattern.test(value))) {
    error = 'Enter a valid phone number';
  } else if (['number', 'rating', 'linearScale'].includes(field.type)) {
    if (typeof value !== 'number' || Number.isNaN(value)) error = 'Enter a valid number';
    else if (rules.min !== undefined && value < Number(rules.min)) error = `Must be at least ${rules.min}`;
    else if (rules.max !== undefined && value > Number(rules.max)) error = `Must be at most ${rules.max}`;
    else if (rules.integerOnly && !Number.isInteger(value)) error = 'Enter a whole number';
    else if (rules.positiveOnly && value <= 0) error = 'Enter a positive number';
    else if (
      rules.decimalPrecision !== undefined &&
      (String(value).split('.')[1]?.length || 0) > rules.decimalPrecision
    ) error = `Use no more than ${rules.decimalPrecision} decimal places`;
  } else if (['date', 'time', 'dateTime'].includes(field.type)) {
    const timeValid = field.type === 'time' && typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    const parsed = field.type === 'time' ? null : new Date(value);
    if (
      typeof value !== 'string' ||
      (!timeValid && (field.type === 'time' || Number.isNaN(parsed.getTime())))
    ) error = `Enter a valid ${field.type}`;
    else if (field.type === 'time') error = null;
    else if (rules.minDate && parsed < new Date(rules.minDate)) error = `Date must be on or after ${rules.minDate}`;
    else if (rules.maxDate && parsed > new Date(rules.maxDate)) error = `Date must be on or before ${rules.maxDate}`;
    else if (rules.futureOnly && parsed <= new Date()) error = 'Choose a future date';
    else if (rules.pastOnly && parsed >= new Date()) error = 'Choose a past date';
  } else if (['dropdown', 'radio'].includes(field.type)) {
    const allowed = new Set((field.options || []).map((option) => option.value));
    if (typeof value !== 'string' || (!allowed.has(value) && !(rules.allowOther && value.startsWith('other:')))) {
      error = 'Choose one of the available options';
    }
  } else if (field.type === 'checkbox') {
    const allowed = new Set((field.options || []).map((option) => option.value));
    if (!Array.isArray(value) || value.some((item) => !allowed.has(item))) error = 'Choose only available options';
    else if (rules.minSelections !== undefined && value.length < rules.minSelections) error = `Choose at least ${rules.minSelections} options`;
    else if (rules.maxSelections !== undefined && value.length > rules.maxSelections) error = `Choose at most ${rules.maxSelections} options`;
  } else if (field.type === 'boolean' && typeof value !== 'boolean') {
    error = 'Choose yes or no';
  } else if (field.type === 'file') {
    const files = Array.isArray(value) ? value : [value];
    if (files.some((file) => !file || typeof file.name !== 'string' || typeof file.size !== 'number')) {
      error = 'Invalid file metadata';
    } else if (rules.maxFiles && files.length > rules.maxFiles) error = `Upload at most ${rules.maxFiles} files`;
    else if (rules.maxSizeMb && files.some((file) => file.size > rules.maxSizeMb * 1024 * 1024)) {
      error = `Each file must be ${rules.maxSizeMb} MB or smaller`;
    } else if (
      rules.allowedTypes?.length &&
      files.some((file) => !rules.allowedTypes.includes(file.type))
    ) error = 'One or more files have an unsupported type';
  } else if (['address', 'name'].includes(field.type) && (typeof value !== 'object' || Array.isArray(value))) {
    error = `Enter a valid ${field.type}`;
  }

  return error ? rules.customMessage || error : null;
}

export function validateSubmission(schema, rawAnswers) {
  const fields = flattenFields(schema);
  const fieldMap = new Map(fields.map((field) => [field.id, field]));
  const values = {};
  const seen = new Set();
  const fieldErrors = {};

  for (const answer of rawAnswers || []) {
    if (!answer?.fieldId || seen.has(answer.fieldId)) {
      if (answer?.fieldId) fieldErrors[answer.fieldId] = 'Duplicate answer';
      else fieldErrors._form = 'An answer is missing its field ID';
      continue;
    }
    seen.add(answer.fieldId);
    if (!fieldMap.has(answer.fieldId)) {
      fieldErrors[answer.fieldId] = 'This field does not exist in this form version';
      continue;
    }
    values[answer.fieldId] = answer.value;
  }

  const normalized = [];
  for (const field of fields) {
    const section = (schema.sections || []).find((item) => item.id === field.sectionId);
    const sectionVisible = !section?.conditionalLogic || evaluateLogic(section.conditionalLogic, values);
    const state = getFieldState(field, values);
    const visible = sectionVisible && state.visible;
    const value = values[field.id];

    if (!visible) continue;
    if (state.required && isBlank(value)) {
      fieldErrors[field.id] = field.validation?.customMessage || 'This field is required';
      continue;
    }
    if (!isBlank(value)) {
      const error = validateField(field, value);
      if (error) fieldErrors[field.id] = error;
      else {
        const displayValue =
          ['dropdown', 'radio'].includes(field.type)
            ? field.options.find((option) => option.value === value)?.label || value
            : field.type === 'checkbox'
              ? value.map((item) => field.options.find((option) => option.value === item)?.label || item)
              : value;
        normalized.push({
          fieldId: field.id,
          fieldType: field.type,
          fieldLabelSnapshot: field.label,
          value,
          displayValue,
          answeredAt: new Date(),
        });
      }
    }
  }

  if (Object.keys(fieldErrors).length) {
    throw new ApiError(422, 'FORM_VALIDATION_FAILED', 'Some answers are invalid', fieldErrors);
  }
  return normalized;
}
