import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Form } from '../src/models/Form.js';
import { FormVersion } from '../src/models/FormVersion.js';
import { Submission } from '../src/models/Submission.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { hashSchema } from '../src/utils/hashSchema.js';

const option = (id, label, value, order) => ({ id, label, value, order });
const textField = (id, label, order, required = true) => ({
  id,
  type: 'shortText',
  label,
  description: '',
  placeholder: `Enter ${label.toLowerCase()}`,
  order,
  required,
  defaultValue: '',
  validation: { minLength: 2, maxLength: 120 },
  options: [],
  conditionalLogic: null,
  width: 'full',
  hidden: false,
  readOnly: false,
  metadata: {},
});
const emailField = (order = 2) => ({
  ...textField('field_email', 'Email address', order),
  type: 'email',
  validation: {},
});
const schema = (title, fields) => ({
  sections: [
    {
      id: `section_${title.toLowerCase().replaceAll(' ', '_')}`,
      title,
      description: '',
      order: 1,
      conditionalLogic: null,
      collapsed: false,
      fields,
    },
  ],
});

async function version(form, number, status, creator, formSchema, basedOnVersionId = null) {
  return FormVersion.create({
    formId: form.id,
    versionNumber: number,
    status,
    title: form.title,
    description: form.description,
    formSchema,
    settingsSnapshot: form.settings.toObject(),
    changeSummary: number === 1 ? 'Initial form' : `Changes for version ${number}`,
    createdBy: creator.id,
    basedOnVersionId,
    publishedBy: status === 'DRAFT' ? null : creator.id,
    publishedAt: status === 'DRAFT' ? null : new Date(Date.now() - (4 - number) * 86_400_000),
    schemaHash: status === 'DRAFT' ? null : hashSchema(formSchema),
    revision: 0,
  });
}

await connectDatabase();
try {
  await Promise.all([
    User.deleteMany({}),
    Form.deleteMany({}),
    FormVersion.deleteMany({}),
    Submission.deleteMany({}),
    AuditLog.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Creator123!', 12);
  const users = await User.create([
    { name: 'Platform Admin', email: 'admin@formflow.dev', passwordHash, role: 'admin' },
    { name: 'Asha Creator', email: 'creator@formflow.dev', passwordHash, role: 'creator' },
    { name: 'Noah Creator', email: 'creator2@formflow.dev', passwordHash, role: 'creator' },
    { name: 'Riya Respondent', email: 'respondent@formflow.dev', passwordHash, role: 'respondent' },
    { name: 'Sam Respondent', email: 'respondent2@formflow.dev', passwordHash, role: 'respondent' },
  ]);
  const [, creator, creator2, respondent] = users;

  const job = await Form.create({
    title: 'Job Application Form',
    description: 'Apply for an open position.',
    publicId: nanoid(12),
    slug: 'job-application',
    ownerId: creator.id,
    status: 'PUBLISHED',
    latestVersionNumber: 3,
    tags: ['recruiting', 'featured'],
    settings: { collectEmail: true, allowResponseEditing: true, acceptingResponses: true },
  });
  const jobV1Schema = schema('Personal details', [textField('field_name', 'Full name', 1), emailField()]);
  const employment = {
    id: 'field_employment_status',
    type: 'dropdown',
    label: 'Employment status',
    description: '',
    placeholder: '',
    order: 3,
    required: true,
    defaultValue: '',
    validation: {},
    options: [
      option('option_employed', 'Employed', 'employed', 1),
      option('option_student', 'Student', 'student', 2),
    ],
    conditionalLogic: null,
    width: 'full',
    hidden: false,
    readOnly: false,
    metadata: {},
  };
  const company = {
    ...textField('field_company', 'Current company', 4),
    conditionalLogic: {
      action: 'SHOW',
      logicType: 'ALL',
      conditions: [
        { sourceFieldId: 'field_employment_status', operator: 'EQUALS', value: 'employed' },
      ],
    },
  };
  const jobV1 = await version(job, 1, 'DEPRECATED', creator, jobV1Schema);
  const jobV2 = await version(
    job,
    2,
    'DEPRECATED',
    creator,
    schema('Personal details', [...jobV1Schema.sections[0].fields, employment]),
    jobV1.id,
  );
  const jobV3 = await version(
    job,
    3,
    'PUBLISHED',
    creator,
    schema('Personal details', [...jobV1Schema.sections[0].fields, employment, company]),
    jobV2.id,
  );
  job.activeVersionId = jobV3.id;
  await job.save();

  const event = await Form.create({
    title: 'College Event Registration',
    description: 'Register for the annual technology festival.',
    publicId: nanoid(12),
    slug: 'college-event-registration',
    ownerId: creator.id,
    status: 'PUBLISHED',
    latestVersionNumber: 1,
    tags: ['events'],
    settings: { oneResponsePerUser: true, collectEmail: true, acceptingResponses: true },
  });
  const eventV1 = await version(
    event,
    1,
    'PUBLISHED',
    creator,
    schema('Registration', [textField('field_name', 'Student name', 1), emailField()]),
  );
  event.activeVersionId = eventV1.id;
  await event.save();

  const feedback = await Form.create({
    title: 'Customer Feedback Form',
    description: 'Tell us about your experience.',
    publicId: nanoid(12),
    slug: 'customer-feedback',
    ownerId: creator2.id,
    status: 'DRAFT',
    latestVersionNumber: 1,
    tags: ['feedback'],
  });
  await version(
    feedback,
    1,
    'DRAFT',
    creator2,
    schema('Feedback', [
      {
        ...textField('field_rating', 'Overall rating', 1),
        type: 'rating',
        defaultValue: null,
        validation: { min: 1, max: 5 },
      },
    ]),
  );

  const onboarding = await Form.create({
    title: 'Employee Onboarding Form',
    description: 'New employee details and equipment needs.',
    publicId: nanoid(12),
    slug: 'employee-onboarding',
    ownerId: creator2.id,
    status: 'PUBLISHED',
    latestVersionNumber: 1,
    tags: ['hr'],
    settings: { requireAuthentication: true, acceptingResponses: true },
  });
  const onboardingV1 = await version(
    onboarding,
    1,
    'PUBLISHED',
    creator2,
    schema('Employee details', [textField('field_name', 'Legal name', 1), emailField()]),
  );
  onboarding.activeVersionId = onboardingV1.id;
  await onboarding.save();

  await Submission.create([
    {
      formId: job.id,
      formVersionId: jobV1.id,
      formVersionNumber: 1,
      submissionReference: 'DEMOJOBV1A',
      respondentId: respondent.id,
      respondentEmail: respondent.email,
      answers: [
        {
          fieldId: 'field_name',
          fieldType: 'shortText',
          fieldLabelSnapshot: 'Full name',
          value: 'Riya Respondent',
          displayValue: 'Riya Respondent',
        },
        {
          fieldId: 'field_email',
          fieldType: 'email',
          fieldLabelSnapshot: 'Email address',
          value: respondent.email,
          displayValue: respondent.email,
        },
      ],
      status: 'SUBMITTED',
      submittedAt: new Date(Date.now() - 172_800_000),
      schemaHash: jobV1.schemaHash,
    },
    {
      formId: job.id,
      formVersionId: jobV3.id,
      formVersionNumber: 3,
      submissionReference: 'DEMOJOBV3A',
      respondentEmail: 'candidate@example.com',
      answers: [
        {
          fieldId: 'field_name',
          fieldType: 'shortText',
          fieldLabelSnapshot: 'Full name',
          value: 'Demo Candidate',
          displayValue: 'Demo Candidate',
        },
      ],
      status: 'SUBMITTED',
      submittedAt: new Date(),
      schemaHash: jobV3.schemaHash,
    },
  ]);

  console.log('Seed complete.');
  console.log('Admin: admin@formflow.dev / Creator123!');
  console.log('Creator: creator@formflow.dev / Creator123!');
  console.log('Respondent: respondent@formflow.dev / Creator123!');
} finally {
  await disconnectDatabase();
}
