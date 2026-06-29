import { stableStringify } from '../utils/hashSchema.js';

const comparableProperties = [
  'label',
  'description',
  'placeholder',
  'type',
  'required',
  'defaultValue',
  'validation',
  'options',
  'conditionalLogic',
  'width',
  'hidden',
  'readOnly',
  'metadata',
];

function indexVersion(version) {
  const sections = new Map();
  const fields = new Map();
  for (const section of version.schema.sections || []) {
    sections.set(section.id, section);
    for (const field of section.fields || []) {
      fields.set(field.id, { ...field, sectionId: section.id });
    }
  }
  return { sections, fields };
}

export function compareVersions(fromVersion, toVersion) {
  const from = indexVersion(fromVersion);
  const to = indexVersion(toVersion);
  const changes = [];

  for (const [id, section] of to.sections) {
    if (!from.sections.has(id)) {
      changes.push({ type: 'SECTION_ADDED', sectionId: id, newValue: section.title });
    } else {
      const oldSection = from.sections.get(id);
      for (const property of ['title', 'description', 'conditionalLogic']) {
        if (stableStringify(oldSection[property]) !== stableStringify(section[property])) {
          changes.push({
            type: 'SECTION_MODIFIED',
            sectionId: id,
            property,
            oldValue: oldSection[property],
            newValue: section[property],
          });
        }
      }
      if (oldSection.order !== section.order) {
        changes.push({ type: 'SECTION_MOVED', sectionId: id, oldValue: oldSection.order, newValue: section.order });
      }
    }
  }
  for (const [id, section] of from.sections) {
    if (!to.sections.has(id)) changes.push({ type: 'SECTION_REMOVED', sectionId: id, oldValue: section.title });
  }

  for (const [id, field] of to.fields) {
    const oldField = from.fields.get(id);
    if (!oldField) {
      changes.push({ type: 'FIELD_ADDED', fieldId: id, fieldLabel: field.label, newValue: field });
      continue;
    }
    if (oldField.order !== field.order || oldField.sectionId !== field.sectionId) {
      changes.push({
        type: 'FIELD_MOVED',
        fieldId: id,
        fieldLabel: field.label,
        oldValue: { sectionId: oldField.sectionId, order: oldField.order },
        newValue: { sectionId: field.sectionId, order: field.order },
      });
    }
    for (const property of comparableProperties) {
      if (stableStringify(oldField[property]) !== stableStringify(field[property])) {
        changes.push({
          type: 'FIELD_MODIFIED',
          fieldId: id,
          fieldLabel: field.label,
          property,
          oldValue: oldField[property],
          newValue: field[property],
        });
      }
    }
  }
  for (const [id, field] of from.fields) {
    if (!to.fields.has(id)) {
      changes.push({ type: 'FIELD_REMOVED', fieldId: id, fieldLabel: field.label, oldValue: field });
    }
  }

  for (const property of ['title', 'description', 'settingsSnapshot']) {
    if (stableStringify(fromVersion[property]) !== stableStringify(toVersion[property])) {
      changes.push({
        type: 'FORM_MODIFIED',
        property,
        oldValue: fromVersion[property],
        newValue: toVersion[property],
      });
    }
  }

  const count = (type) => changes.filter((item) => item.type === type).length;
  return {
    summary: {
      fieldsAdded: count('FIELD_ADDED'),
      fieldsRemoved: count('FIELD_REMOVED'),
      fieldsModified: new Set(
        changes.filter((item) => item.type === 'FIELD_MODIFIED').map((item) => item.fieldId),
      ).size,
      fieldsMoved: count('FIELD_MOVED'),
      sectionsChanged: changes.filter((item) => item.type.startsWith('SECTION_')).length,
      totalChanges: changes.length,
    },
    changes,
  };
}
