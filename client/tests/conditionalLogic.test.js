import { describe, expect, test } from 'vitest';
import { evaluateLogic, fieldState } from '../src/utils/conditionalLogic.js';

describe('conditional logic', () => {
  test('supports all and any rule groups', () => {
    const conditions = [
      { sourceFieldId: 'country', operator: 'EQUALS', value: 'US' },
      { sourceFieldId: 'age', operator: 'GREATER_THAN', value: 17 },
    ];
    expect(evaluateLogic({ logicType: 'ALL', conditions }, { country: 'US', age: 20 })).toBe(true);
    expect(evaluateLogic({ logicType: 'ANY', conditions }, { country: 'CA', age: 20 })).toBe(true);
  });

  test('a hidden required field is not required', () => {
    const state = fieldState(
      {
        hidden: false,
        required: true,
        conditionalLogic: {
          action: 'SHOW',
          logicType: 'ALL',
          conditions: [{ sourceFieldId: 'answer', operator: 'EQUALS', value: 'yes' }],
        },
      },
      { answer: 'no' },
    );
    expect(state).toEqual({ visible: false, required: false });
  });
});
