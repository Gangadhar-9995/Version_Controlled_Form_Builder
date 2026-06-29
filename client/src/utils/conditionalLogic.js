const empty = (value) =>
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
      return empty(actual);
    case 'IS_NOT_EMPTY':
      return !empty(actual);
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

export function fieldState(field, values) {
  let visible = !field.hidden;
  let required = field.required;
  if (field.conditionalLogic) {
    const matches = evaluateLogic(field.conditionalLogic, values);
    if (field.conditionalLogic.action === 'SHOW') visible = matches;
    if (field.conditionalLogic.action === 'HIDE') visible = !matches;
    if (field.conditionalLogic.action === 'REQUIRE') required = required || matches;
  }
  return { visible, required: visible && required };
}
