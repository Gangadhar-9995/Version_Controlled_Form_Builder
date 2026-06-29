import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { app } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { FormVersion } from '../../src/models/FormVersion.js';

let replica;
let token;
let form;
let version;

const auth = () => ({ Authorization: `Bearer ${token}` });
const validSchema = {
  sections: [
    {
      id: 'section_main',
      title: 'Main',
      description: '',
      order: 1,
      conditionalLogic: null,
      fields: [
        {
          id: 'field_email',
          type: 'email',
          label: 'Email',
          description: '',
          placeholder: 'you@example.com',
          order: 1,
          required: true,
          defaultValue: '',
          validation: {},
          options: [],
          conditionalLogic: null,
          width: 'full',
          hidden: false,
          readOnly: false,
          metadata: {},
        },
      ],
    },
  ],
};

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(replica.getUri());
  const registration = await request(app).post('/api/v1/auth/register').send({
    name: 'Creator',
    email: 'creator@test.dev',
    password: 'Creator123!',
  });
  if (registration.status !== 201) {
    throw new Error(`Registration failed: ${registration.status} ${JSON.stringify(registration.body)}`);
  }
  token = registration.body.data.accessToken;
  const login = await request(app).post('/api/v1/auth/login').send({
    email: 'creator@test.dev',
    password: 'Creator123!',
  });
  expect(login.status).toBe(200);
});

afterAll(async () => {
  await disconnectDatabase();
  await replica?.stop();
});

test('create, revision-save, publish, load publicly, submit exact version, and unpublish', async () => {
  const created = await request(app)
    .post('/api/v1/forms')
    .set(auth())
    .send({ title: 'Interview Form', description: 'A versioned form', tags: ['demo'] });
  expect(created.status).toBe(201);
  form = created.body.data.form;
  version = created.body.data.version;
  await request(app)
    .patch(`/api/v1/forms/${form._id}`)
    .set(auth())
    .send({ settings: { acceptingResponses: true, allowResponseEditing: true } });

  const saved = await request(app)
    .patch(`/api/v1/forms/${form._id}/versions/${version._id}`)
    .set(auth())
    .send({ schema: validSchema, expectedRevision: 0, changeSummary: 'Add email' });
  expect(saved.status).toBe(200);
  if (!saved.body.data.schema?.sections?.[0]?.fields?.length) {
    throw new Error(`Draft schema was not saved: ${JSON.stringify(saved.body)}`);
  }
  version = saved.body.data;

  const published = await request(app)
    .post(`/api/v1/forms/${form._id}/versions/${version._id}/publish`)
    .set(auth());
  expect(published.status).toBe(200);
  expect(published.body.data.schemaHash).toHaveLength(64);

  const immutable = await request(app)
    .patch(`/api/v1/forms/${form._id}/versions/${version._id}`)
    .set(auth())
    .send({ title: 'Mutated', expectedRevision: version.revision });
  expect(immutable.status).toBe(409);
  expect(immutable.body.error.code).toBe('PUBLISHED_VERSION_IMMUTABLE');

  const publicForm = await request(app).get(`/api/v1/public/forms/${form.slug}`);
  expect(publicForm.status).toBe(200);
  expect(publicForm.body.data.version.id).toBe(version._id);

  const submitted = await request(app)
    .post(`/api/v1/public/forms/${form.slug}/submissions`)
    .send({
      formVersionId: version._id,
      openedAt: publicForm.body.data.openedAt,
      source: 'test',
      answers: [{ fieldId: 'field_email', value: 'ada@example.com' }],
    });
  if (submitted.status !== 201) {
    throw new Error(`Submission failed: ${submitted.status} ${JSON.stringify(submitted.body)}`);
  }
  expect(submitted.status).toBe(201);
  expect(submitted.body.data.formVersionNumber).toBe(1);
  expect(submitted.body.data.editToken).toBeTruthy();

  const invalid = await request(app)
    .post(`/api/v1/public/forms/${form.slug}/submissions`)
    .send({
      formVersionId: version._id,
      openedAt: publicForm.body.data.openedAt,
      answers: [{ fieldId: 'field_email', value: 'not-email' }],
    });
  expect(invalid.status).toBe(422);
  expect(invalid.body.error.fieldErrors.field_email).toMatch(/valid email/);

  const submissions = await request(app)
    .get(`/api/v1/forms/${form._id}/submissions`)
    .set(auth());
  expect(submissions.body.data[0].formVersionId).toBe(version._id);

  const edited = await request(app)
    .patch(`/api/v1/submissions/${submissions.body.data[0]._id}`)
    .set('x-edit-token', submitted.body.data.editToken)
    .send({ answers: [{ fieldId: 'field_email', value: 'updated@example.com' }] });
  expect(edited.status).toBe(200);
  expect(edited.body.data.status).toBe('UPDATED');

  const csv = await request(app)
    .get(`/api/v1/forms/${form._id}/submissions/export?versionId=${version._id}`)
    .set(auth());
  expect(csv.status).toBe(200);
  expect(csv.text).toContain('updated@example.com');

  const unpublished = await request(app)
    .post(`/api/v1/forms/${form._id}/unpublish`)
    .set(auth());
  expect(unpublished.status).toBe(200);
  expect((await request(app).get(`/api/v1/public/forms/${form.slug}`)).status).toBe(404);
});

test('two clients saving the same revision produce one conflict without overwriting', async () => {
  await request(app).patch(`/api/v1/forms/${form._id}`).set(auth()).send({
    settings: { acceptingResponses: true },
  });
  const cloned = await request(app)
    .post(`/api/v1/forms/${form._id}/versions`)
    .set(auth())
    .send({ basedOnVersionId: version._id });
  expect(cloned.status).toBe(201);
  const draft = cloned.body.data;
  const [clientA, clientB] = await Promise.all([
    request(app)
      .patch(`/api/v1/forms/${form._id}/versions/${draft._id}`)
      .set(auth())
      .send({ title: 'Client A wins', expectedRevision: 0 }),
    request(app)
      .patch(`/api/v1/forms/${form._id}/versions/${draft._id}`)
      .set(auth())
      .send({ title: 'Client B loses', expectedRevision: 0 }),
  ]);
  expect([clientA.status, clientB.status].sort()).toEqual([200, 409]);
  const stored = await FormVersion.findById(draft._id);
  expect(['Client A wins', 'Client B loses']).toContain(stored.title);
  const loserTitle = clientA.status === 409 ? 'Client A wins' : 'Client B loses';
  expect(stored.title).not.toBe(loserTitle);
});

test('concurrent version creation allocates unique sequential numbers', async () => {
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      request(app)
        .post(`/api/v1/forms/${form._id}/versions`)
        .set(auth())
        .send({ basedOnVersionId: version._id }),
    ),
  );
  expect(results.every((response) => response.status === 201)).toBe(true);
  const numbers = results.map((response) => response.body.data.versionNumber).sort((a, b) => a - b);
  expect(new Set(numbers).size).toBe(3);
  expect(numbers[1]).toBe(numbers[0] + 1);
  expect(numbers[2]).toBe(numbers[1] + 1);
});

test('a publishing race has one winner and one successful audit record', async () => {
  const cloned = await request(app)
    .post(`/api/v1/forms/${form._id}/versions`)
    .set(auth())
    .send({ basedOnVersionId: version._id });
  const draft = cloned.body.data;
  const results = await Promise.all([
    request(app).post(`/api/v1/forms/${form._id}/versions/${draft._id}/publish`).set(auth()),
    request(app).post(`/api/v1/forms/${form._id}/versions/${draft._id}/publish`).set(auth()),
  ]);
  expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
  expect(
    await AuditLog.countDocuments({ action: 'VERSION_PUBLISHED', resourceId: draft._id }),
  ).toBe(1);
});

test('the database uniqueness guard prevents concurrent duplicate responses', async () => {
  await request(app).patch(`/api/v1/forms/${form._id}`).set(auth()).send({
    status: 'PUBLISHED',
    settings: {
      acceptingResponses: true,
      oneResponsePerUser: true,
      allowAnonymousResponses: true,
      oldVersionGracePeriodMinutes: 60,
    },
  });
  const active = await FormVersion.findOne({ formId: form._id, status: 'PUBLISHED' });
  const publicForm = await request(app).get(`/api/v1/public/forms/${form.slug}`);
  const responses = await Promise.all(
    Array.from({ length: 3 }, () =>
      request(app)
        .post(`/api/v1/public/forms/${form.slug}/submissions`)
        .send({
          formVersionId: active.id,
          openedAt: publicForm.body.data.openedAt,
          respondentEmail: 'single@example.com',
          answers: [{ fieldId: 'field_email', value: 'single@example.com' }],
        }),
    ),
  );
  if (!responses.some((response) => response.status === 201)) {
    throw new Error(
      `Concurrent submissions failed: ${JSON.stringify(responses.map((response) => [response.status, response.body]))}`,
    );
  }
  expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
  expect(responses.filter((response) => response.status === 409)).toHaveLength(2);
});

test('collaborator permissions enforce view, edit, update, and removal', async () => {
  const collaboratorRegistration = await request(app).post('/api/v1/auth/register').send({
    name: 'Collaborator',
    email: 'collaborator@test.dev',
    password: 'Collaborator123!',
  });
  const collaborator = collaboratorRegistration.body.data.user;
  const collaboratorToken = collaboratorRegistration.body.data.accessToken;
  const created = await request(app)
    .post('/api/v1/forms')
    .set(auth())
    .send({ title: 'Collaborative Form', description: '', tags: [] });
  const collaborativeForm = created.body.data.form;
  const collaborativeDraft = created.body.data.version;

  expect(
    (
      await request(app)
        .post(`/api/v1/forms/${collaborativeForm._id}/collaborators`)
        .set(auth())
        .send({ userId: collaborator._id, permission: 'VIEW' })
    ).status,
  ).toBe(201);
  expect(
    (
      await request(app)
        .get(`/api/v1/forms/${collaborativeForm._id}`)
        .set('Authorization', `Bearer ${collaboratorToken}`)
    ).status,
  ).toBe(200);
  expect(
    (
      await request(app)
        .patch(
          `/api/v1/forms/${collaborativeForm._id}/versions/${collaborativeDraft._id}`,
        )
        .set('Authorization', `Bearer ${collaboratorToken}`)
        .send({ title: 'Not yet allowed', expectedRevision: 0 })
    ).status,
  ).toBe(403);

  await request(app)
    .patch(`/api/v1/forms/${collaborativeForm._id}/collaborators/${collaborator._id}`)
    .set(auth())
    .send({ permission: 'EDIT' });
  expect(
    (
      await request(app)
        .patch(
          `/api/v1/forms/${collaborativeForm._id}/versions/${collaborativeDraft._id}`,
        )
        .set('Authorization', `Bearer ${collaboratorToken}`)
        .send({ title: 'Collaborator edit', expectedRevision: 0 })
    ).status,
  ).toBe(200);

  await request(app)
    .delete(`/api/v1/forms/${collaborativeForm._id}/collaborators/${collaborator._id}`)
    .set(auth());
  expect(
    (
      await request(app)
        .get(`/api/v1/forms/${collaborativeForm._id}`)
        .set('Authorization', `Bearer ${collaboratorToken}`)
    ).status,
  ).toBe(403);
});
