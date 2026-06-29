import { FIELD_TYPES } from '../constants/index.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { validateConditionalLogic } from './conditionalLogicService.js';

const choiceTypes = new Set(['dropdown', 'radio', 'checkbox']);

export function flattenFields(schema) {
  return (schema.sections || []).flatMap((section) =>
    (section.fields || []).map((field) => ({
      ...(typeof field.toObject === 'function' ? field.toObject() : field),
      sectionId: section.id,
    })),
  );
}

export function validateFormSchema(schema) {
  const errors = [];
  const sections = schema?.sections;

  if (!Array.isArray(sections) || sections.length === 0) {
    errors.push('At least one section is required');
  }
  if ((sections || []).length > env.MAX_SECTIONS_PER_FORM) {
    errors.push(`A form may contain at most ${env.MAX_SECTIONS_PER_FORM} sections`);
  }

  const sectionIds = new Set();
  const fieldMap = new Map();
  let fieldCount = 0;

  for (const [sectionIndex, section] of (sections || []).entries()) {
    if (!section.id || sectionIds.has(section.id)) errors.push(`Section ${sectionIndex + 1} has an invalid or duplicate ID`);
    sectionIds.add(section.id);
    if (!section.title?.trim()) errors.push(`Section ${sectionIndex + 1} needs a title`);

    for (const [fieldIndex, field] of (section.fields || []).entries()) {
      fieldCount += 1;
      const location = `Field ${fieldIndex + 1} in section "${section.title || section.id}"`;
      if (!field.id || fieldMap.has(field.id)) errors.push(`${location} has an invalid or duplicate ID`);
      if (!FIELD_TYPES.includes(field.type)) errors.push(`${location} has unsupported type ${field.type}`);
      if (!field.label?.trim()) errors.push(`${location} needs a label`);
      fieldMap.set(field.id, field);

      if (choiceTypes.has(field.type)) {
        if (!field.options?.length) errors.push(`${location} needs at least one option`);
        if ((field.options || []).length > env.MAX_OPTIONS_PER_FIELD) {
          errors.push(`${location} exceeds the option limit`);
        }
        const optionValues = new Set();
        const optionIds = new Set();
        for (const option of field.options || []) {
          if (!option.label?.trim() || option.value === undefined || option.value === '') {
            errors.push(`${location} has an incomplete option`);
          }
          if (optionValues.has(option.value)) errors.push(`${location} has duplicate option value "${option.value}"`);
          if (!option.id || optionIds.has(option.id)) errors.push(`${location} has duplicate option IDs`);
          optionValues.add(option.value);
          optionIds.add(option.id);
        }
      }

      const validation = field.validation || {};
      if (
        validation.minLength !== undefined &&
        validation.maxLength !== undefined &&
        validation.minLength > validation.maxLength
      ) {
        errors.push(`${location} has minimum length greater than maximum length`);
      }
      if (
        validation.min !== undefined &&
        validation.max !== undefined &&
        Number(validation.min) > Number(validation.max)
      ) {
        errors.push(`${location} has minimum value greater than maximum value`);
      }
      if (validation.pattern) {
        try {
          new RegExp(validation.pattern);
        } catch {
          errors.push(`${location} has an invalid regular expression`);
        }
      }
    }
  }

  if (fieldCount > env.MAX_FIELDS_PER_FORM) {
    errors.push(`A form may contain at most ${env.MAX_FIELDS_PER_FORM} fields`);
  }

  if (errors.length) {
    throw new ApiError(422, 'INVALID_FORM_SCHEMA', 'The form schema is invalid', errors);
  }

  validateConditionalLogic(schema, fieldMap);
  return { fieldMap, fieldCount };
}
