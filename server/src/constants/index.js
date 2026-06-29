export const ROLES = Object.freeze({
  RESPONDENT: 'respondent',
  CREATOR: 'creator',
  ADMIN: 'admin',
});

export const FORM_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  UNPUBLISHED: 'UNPUBLISHED',
  ARCHIVED: 'ARCHIVED',
});

export const VERSION_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  DEPRECATED: 'DEPRECATED',
  ARCHIVED: 'ARCHIVED',
});

export const SUBMISSION_STATUS = Object.freeze({
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  UPDATED: 'UPDATED',
  WITHDRAWN: 'WITHDRAWN',
});

export const FIELD_TYPES = Object.freeze([
  'shortText',
  'longText',
  'email',
  'phone',
  'number',
  'date',
  'time',
  'dateTime',
  'dropdown',
  'radio',
  'checkbox',
  'boolean',
  'rating',
  'linearScale',
  'file',
  'sectionHeading',
  'paragraph',
  'url',
  'address',
  'name',
]);

export const LOGIC_OPERATORS = Object.freeze([
  'EQUALS',
  'NOT_EQUALS',
  'CONTAINS',
  'NOT_CONTAINS',
  'GREATER_THAN',
  'LESS_THAN',
  'IS_EMPTY',
  'IS_NOT_EMPTY',
  'IN',
  'NOT_IN',
]);
