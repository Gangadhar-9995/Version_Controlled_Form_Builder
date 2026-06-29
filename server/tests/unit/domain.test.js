import { ApiError } from '../../src/utils/ApiError.js';
import { hashSchema, stableStringify } from '../../src/utils/hashSchema.js';
import {
  evaluateCondition,
  evaluateLogic,
  getFieldState,
} from '../../src/services/conditionalLogicService.js';
import { validateFormSchema } from '../../src/services/schemaService.js';
import { validateSubmission } from '../../src/services/submissionValidationService.js';
import { compareVersions } from '../../src/services/versionComparisonService.js';

const field = (overrides = {}) => ({
  id: 'field_name',
  type: 'shortText',
  label: 'Name',
  order: 1,
  required: true,
  validation: { minLength: 2 },
  options: [],
  conditionalLogic: null,
  width: 'full',
  hidden: false,
  readOnly: false,
  ...overrides,
});

const schema = (fields = [field()]) => ({
  sections: [
    {
      id: 'section_1',
      title: 'Details',
      order: 1,
      conditionalLogic: null,
      fields,
    },
  ],
});

describe('domain services', () => {
  test('schema hashing is deterministic regardless of object key order', () => {
    expect(stableStringify({ b: 2, a: 1 })).toBe(stableStringify({ a: 1, b: 2 }));
    expect(hashSchema({ b: 2, a: 1 })).toBe(hashSchema({ a: 1, b: 2 }));
  });

  test('conditional operators and field state are evaluated consistently', () => {
    expect(
      evaluateCondition({ sourceFieldId: 'status', operator: 'EQUALS', value: 'employed' }, { status: 'employed' }),
    ).toBe(true);
    const logic = {
      action: 'SHOW',
      logicType: 'ALL',
      conditions: [{ sourceFieldId: 'status', operator: 'NOT_EQUALS', value: 'student' }],
    };
    expect(evaluateLogic(logic, { status: 'employed' })).toBe(true);
    expect(getFieldState({ required: true, hidden: false, conditionalLogic: logic }, { status: 'student' })).toEqual({
      visible: false,
      required: false,
    });
  });

  test('schema validation rejects duplicate options and circular dependencies', () => {
    expect(() =>
      validateFormSchema(
        schema([
          field({
            id: 'a',
            conditionalLogic: {
              action: 'SHOW',
              logicType: 'ALL',
              conditions: [{ sourceFieldId: 'b', operator: 'EQUALS', value: 'yes' }],
            },
          }),
          field({
            id: 'b',
            conditionalLogic: {
              action: 'SHOW',
              logicType: 'ALL',
              conditions: [{ sourceFieldId: 'a', operator: 'EQUALS', value: 'yes' }],
            },
          }),
        ]),
      ),
    ).toThrow(ApiError);

    expect(() =>
      validateFormSchema(
        schema([
          field({
            type: 'dropdown',
            options: [
              { id: 'o1', label: 'One', value: 'same', order: 1 },
              { id: 'o2', label: 'Two', value: 'same', order: 2 },
            ],
          }),
        ]),
      ),
    ).toThrow(/invalid/i);
  });

  test('submission validation excludes hidden answers and returns snapshots', () => {
    const formSchema = schema([
      field(),
      field({
        id: 'company',
        label: 'Company',
        conditionalLogic: {
          action: 'SHOW',
          logicType: 'ALL',
          conditions: [{ sourceFieldId: 'status', operator: 'EQUALS', value: 'employed' }],
        },
      }),
      field({
        id: 'status',
        type: 'dropdown',
        label: 'Status',
        options: [
          { id: 'student', label: 'Student', value: 'student', order: 1 },
          { id: 'employed', label: 'Employed', value: 'employed', order: 2 },
        ],
      }),
    ]);
    const result = validateSubmission(formSchema, [
      { fieldId: 'field_name', value: 'Ada' },
      { fieldId: 'status', value: 'student' },
      { fieldId: 'company', value: 'Should be removed' },
    ]);
    expect(result.map((answer) => answer.fieldId)).toEqual(['field_name', 'status']);
    expect(result[0].fieldLabelSnapshot).toBe('Name');
  });

  test('submission validation reports errors by stable field ID', () => {
    try {
      validateSubmission(schema(), [{ fieldId: 'field_name', value: 'A' }]);
      throw new Error('Expected validation failure');
    } catch (error) {
      expect(error.code).toBe('FORM_VALIDATION_FAILED');
      expect(error.details.field_name).toMatch(/at least 2/);
    }
  });

  test('semantic comparison classifies additions, modifications and moves', () => {
    const from = {
      title: 'Form',
      description: '',
      settingsSnapshot: {},
      schema: schema([field()]),
    };
    const to = {
      ...from,
      schema: schema([
        field({ label: 'Full name', order: 2 }),
        field({ id: 'email', type: 'email', label: 'Email', order: 1 }),
      ]),
    };
    const result = compareVersions(from, to);
    expect(result.summary.fieldsAdded).toBe(1);
    expect(result.summary.fieldsModified).toBe(1);
    expect(result.summary.fieldsMoved).toBe(1);
  });
});
