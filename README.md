# FormFlow — Version-Controlled Dynamic Form Builder

FormFlow is a production-style MERN application for building dynamic forms, publishing immutable versions, and collecting responses against the exact schema a respondent opened. It solves the quiet but serious problem in ordinary form systems: when a form changes, historical answers can lose their original meaning.

## Why versioning matters

A `Form` is the long-lived identity and public URL. Each `FormVersion` owns a complete, independent schema. Publishing computes a deterministic SHA-256 schema hash and makes that version immutable. Editing continues only by cloning a version into the next sequential draft. A `Submission` stores both `formVersionId` and label/type snapshots, so publishing version 4 never rewrites a response collected by version 1.

## Features

- JWT access tokens and rotating HTTP-only refresh cookies
- Respondent, creator, collaborator, and admin permissions
- Drag-and-drop fields and movement between sections
- 20 extensible field types through a renderer registry
- Debounced autosave with explicit revision conflict handling
- Schema validation, conditional logic, and cycle detection
- Atomic publication, active-version updates, and audit logging
- Exact-version server-side submission validation
- Grace-period support for forms opened before a new publication
- Semantic version comparison: added, removed, modified, and moved
- Version-filtered submissions, CSV export, receipts, and basic statistics
- Admin users/forms/statistics/audit views
- Unit, integration, and mandatory concurrency tests
- Seed data, Postman collection, Docker Compose, and Mermaid documentation

## Technology

React 19, Vite, React Router, Redux Toolkit, Axios, Tailwind CSS, React Hook Form, dnd-kit, Recharts, Node.js, Express, MongoDB, Mongoose, Zod, JWT, bcrypt, Pino, Jest, Supertest, Vitest, React Testing Library, and MongoDB Memory Server.

JavaScript is used throughout; there is no TypeScript, cloud infrastructure, Kubernetes, or analytics subsystem.

## Architecture

```text
Browser
  ├─ Creator UI: builder, versions, comparison, submissions, admin
  └─ Public UI: schema renderer and receipt
             │ REST /api/v1
Express ─ middleware ─ controllers ─ services ─ Mongoose
                                  │
                                  ├─ version/schema engine
                                  ├─ conditional logic
                                  ├─ response validation
                                  └─ semantic comparison
                                             │
                                           MongoDB
```

Controllers only translate HTTP requests and responses. Services own access decisions, transactions, validation, version allocation, publication, comparison, and submission behavior.

## Repository

```text
client/
  src/api, components, layouts, pages, store, utils
  tests/
server/
  src/config, controllers, middleware, models, routes, services, validators, utils
  scripts/seed.js
  tests/unit, tests/integration
docs/
postman/
docker-compose.yml
```

## Main collections

| Collection | Purpose |
|---|---|
| `users` | Identity, role, active status, and hidden password hash |
| `forms` | Stable form identity, owner, public URL, settings, and active version |
| `formversions` | Complete schema snapshot, revision, publication metadata, and hash |
| `submissions` | Exact version reference and typed answer snapshots |
| `auditlogs` | Actor/action/resource history |
| `refreshtokens` | Hashed, revocable refresh-token records |

See [database schema documentation](docs/DATABASE.md).

## Form and version lifecycle

A new form atomically creates version 1 as `DRAFT`. Draft saves use a compare-and-swap query on `revision`. Publication validates IDs, options, references, cycles, field settings, and regexes; computes the schema hash; marks the draft `PUBLISHED`; deprecates the previously active version; updates `Form.activeVersionId`; and writes one audit record in the same transaction.

Published schema/title/settings mutations are blocked in both the service and Mongoose model middleware. A published version never transitions back to draft.

## Submission behavior

The public endpoint resolves the active published version and returns its ID with an `openedAt` timestamp. The browser sends that same ID back. The server never substitutes the current active version.

If a new version was published while the respondent was filling the old one, the old version is accepted when the session began before the new publication and remains inside `oldVersionGracePeriodMinutes` (60 by default). It is validated against the old schema and stored with the old hash. Otherwise the API returns HTTP 410.

Server validation is authoritative. It re-evaluates visibility and requirements, ignores inactive hidden answers, rejects unknown/duplicate fields, validates types and configured bounds, and returns errors keyed by stable field ID.

## Optimistic concurrency and autosave

The builder sends:

```json
{ "schema": { "sections": [] }, "expectedRevision": 7 }
```

MongoDB updates only a draft whose current revision is 7, then increments it to 8. A stale editor receives HTTP 409 `VERSION_CONFLICT`; their data does not overwrite the winner. The client debounces saves, cancels obsolete requests, exposes saving/saved/failed/conflict states, provides “Save now,” and warns before closing a dirty page.

## Conditional logic

Fields support `SHOW`, `HIDE`, and `REQUIRE` actions with `ALL`/`ANY` groups and the operators `EQUALS`, `NOT_EQUALS`, `CONTAINS`, `NOT_CONTAINS`, `GREATER_THAN`, `LESS_THAN`, `IS_EMPTY`, `IS_NOT_EMPTY`, `IN`, and `NOT_IN`.

The publishing validator rejects missing references, self-dependencies, and dependency cycles. Equivalent evaluators run in React for instant feedback and on the server for authority.

## Version comparison

Comparison indexes sections and fields by stable ID rather than diffing raw JSON. It identifies section changes; field additions/removals; property-level modifications; and movement by section/order. Results include old/new values and summary counts.

## Local setup

Requirements: Node.js 22+, npm 10+, and MongoDB 7 configured as a single-node replica set (transactions require it).

```bash
npm install
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
npm run dev
```

Set local `MONGODB_URI` to a replica-set MongoDB URI. The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:5000`.

### Seed

```bash
npm run seed
```

Development credentials (all passwords are `Creator123!`):

- `admin@formflow.dev`
- `creator@formflow.dev`
- `creator2@formflow.dev`
- `respondent@formflow.dev`

The seed creates four forms, a draft-only form, a one-version published form, a three-version form, conditional logic, and submissions tied to versions 1 and 3.

## Docker

```bash
docker compose up --build
docker compose exec server npm run seed
```

This starts MongoDB as a single-node replica set, Express on port 5000, and the nginx-served React app on port 5173. The `mongo_data` volume is persistent.

## Test and quality commands

```bash
npm test
npm run lint
npm run build
```

Server tests cover schema validation, field validation, conditional logic, cycles, hashing, comparison, exact-version submission tracking, authentication, publication immutability, public loading, unpublishing, revision conflicts, concurrent version allocation, publication races, and concurrent duplicate-response prevention.

## API and Postman

- [API reference](docs/API.md)
- [Postman collection](postman/FormFlow.postman_collection.json)
- [Mermaid lifecycle and sequence diagrams](docs/DIAGRAMS.md)

Import the collection, set `baseUrl`, register or log in, and its scripts store `accessToken`, `formId`, and `versionId`.

## Security and operational choices

Helmet, credential-aware CORS, rate limiting, request-size limits, NoSQL sanitization, request IDs, Pino redaction, bcrypt, input schemas, centralized errors, hidden password/token hashes, restricted upload metadata, and production stack suppression are included. Refresh tokens are hashed in MongoDB and rotated when refreshed.

## Screenshots

Add project screenshots here after running the seeded app:

- `docs/screenshots/dashboard.png`
- `docs/screenshots/builder.png`
- `docs/screenshots/version-comparison.png`
- `docs/screenshots/public-form.png`
- `docs/screenshots/submissions.png`

## Known limitations

- Development file fields store validated metadata; binary local upload persistence is not included.
- Conditional editing UI currently creates one condition per field, while the data model/evaluators support multi-condition groups.
- Form collaboration is permission-based but has no invitation email flow.
- Refresh-token expiry duration in the cookie is fixed at seven days to match the default configuration.
- MongoDB transactions require a replica set; Docker configures one automatically.
- Submission anonymization policy is intentionally conservative and can be added as a dedicated audited workflow.

## Future improvements

Add multi-condition visual grouping, local binary upload streaming, accessibility audits, reusable field templates, email notifications, response anonymization, printable branded receipts, and richer option/rating operational summaries.

## Interview explanation

The central design choice is separating form identity from immutable schema versions. Draft concurrency uses atomic revision matching; version allocation uses an atomic counter inside a transaction and a unique compound index; publication is a transaction; duplicate-response protection uses a deterministic identity hash with a partial unique index. Stable nested IDs make semantic comparison and conditional references reliable. Frontend validation improves usability, but the backend rebuilds visibility and validation from the exact stored version before writing.

## Resume bullets

- Built a MERN dynamic form platform with immutable schema versions, exact-version response tracking, and semantic version comparison.
- Designed transactional publication and sequential version allocation with optimistic draft concurrency and race-condition tests.
- Implemented schema-driven React rendering, drag-and-drop form authoring, conditional logic, and authoritative dynamic server validation.
- Added JWT/refresh-token authentication, role/collaborator access control, audit logs, CSV export, operational statistics, Docker, and automated tests.
