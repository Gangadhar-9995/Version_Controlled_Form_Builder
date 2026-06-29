import { ApiError } from '../utils/ApiError.js';
import { LOGIC_OPERATORS } from '../constants/index.js';

const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

export function evaluateCondition(condition, values) {
  const actual = values[condition.sourceFieldId];
  const expected = condition.value;

  switch (condition.operator) {
    case 'EQUALS':
      return Array.isArray(actual) ? actual.includes(expected) : actual === expected;
    case 'NOT_EQUALS':
      return Array.isArray(actual) ? !actual.includes(expected) : actual !== expected;
    case 'CONTAINS':
      return Array.isArray(actual)
        ? actual.includes(expected)
        : String(actual ?? '').includes(String(expected ?? ''));
    case 'NOT_CONTAINS':
      return Array.isArray(actual)
        ? !actual.includes(expected)
        : !String(actual ?? '').includes(String(expected ?? ''));
    case 'GREATER_THAN':
      return Number(actual) > Number(expected);
    case 'LESS_THAN':
      return Number(actual) < Number(expected);
    case 'IS_EMPTY':
      return isEmpty(actual);
    case 'IS_NOT_EMPTY':
      return !isEmpty(actual);
    case 'IN':
      return Array.isArray(expected) && expected.includes(actual);
    case 'NOT_IN':
      return Array.isArray(expected) && !expected.includes(actual);
    default:
      return false;
  }
}

export function evaluateLogic(logic, values) {
  if (!logic?.conditions?.length) return true;
  const results = logic.conditions.map((condition) => evaluateCondition(condition, values));
  return logic.logicType === 'ANY' ? results.some(Boolean) : results.every(Boolean);
}

export function getFieldState(field, values) {
  let visible = !field.hidden;
  let required = Boolean(field.required);

  if (field.conditionalLogic) {
    const matches = evaluateLogic(field.conditionalLogic, values);
    if (field.conditionalLogic.action === 'SHOW') visible = matches;
    if (field.conditionalLogic.action === 'HIDE') visible = !matches;
    if (field.conditionalLogic.action === 'REQUIRE') required = matches || required;
  }

  return { visible, required: visible && required };
}

export function validateConditionalLogic(schema, fieldMap) {
  const graph = new Map([...fieldMap.keys()].map((id) => [id, []]));
  const errors = [];

  const inspect = (ownerId, logic, ownerType) => {
    if (!logic) return;
    if (!['SHOW', 'HIDE', 'REQUIRE'].includes(logic.action)) {
      errors.push(`${ownerType} ${ownerId} has an invalid conditional action`);
    }
    for (const condition of logic.conditions || []) {
      if (!LOGIC_OPERATORS.includes(condition.operator)) {
        errors.push(`${ownerType} ${ownerId} uses an invalid conditional operator`);
      }
      if (!fieldMap.has(condition.sourceFieldId)) {
        errors.push(`${ownerType} ${ownerId} references missing field ${condition.sourceFieldId}`);
      }
      if (ownerType === 'field' && ownerId === condition.sourceFieldId) {
        errors.push(`Field ${ownerId} cannot depend on itself`);
      }
      if (ownerType === 'field' && graph.has(ownerId)) {
        graph.get(ownerId).push(condition.sourceFieldId);
      }
    }
  };

  for (const section of schema.sections || []) {
    inspect(section.id, section.conditionalLogic, 'section');
    for (const field of section.fields || []) inspect(field.id, field.conditionalLogic, 'field');
  }

  const visiting = new Set();
  const visited = new Set();
  const visit = (id) => {
    if (visiting.has(id)) {
      throw new ApiError(
        422,
        'CIRCULAR_CONDITIONAL_LOGIC',
        `Circular conditional logic includes field ${id}`,
      );
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of graph.get(id) || []) {
      if (graph.has(dependency)) visit(dependency);
    }
    visiting.delete(id);
    visited.add(id);
  };

  for (const id of graph.keys()) visit(id);

  if (errors.length) {
    throw new ApiError(422, 'INVALID_FIELD_REFERENCE', 'Conditional logic is invalid', errors);
  }
}
