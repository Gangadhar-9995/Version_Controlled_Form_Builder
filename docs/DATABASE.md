# Database schema

## User

Unique lowercase `email`; `passwordHash` is excluded by default; `role` is `respondent`, `creator`, or `admin`; `isActive` blocks login. Indexes: email, role, active status.

## Form

Stable identity across versions: title, description, unique `publicId`, unique `slug`, owner, status, `activeVersionId`, monotonic `latestVersionNumber`, access/submission settings, tags, collaborators, and archive timestamp.

Indexes: unique public ID/slug; owner, status, tags, and creation date.

## FormVersion

Independent title, description, nested section/field schema, settings snapshot, revision, status, base version, creator/publication metadata, and deterministic schema hash. The API calls this property `schema`; the Mongoose path is named `formSchema` because `schema` is reserved by Mongoose.

Compound unique index `{ formId: 1, versionNumber: 1 }`. Published mutations of editable paths are rejected by model middleware. Nested sections, fields, and options use stable string IDs rather than MongoDB IDs.

## Submission

References one form and one exact version; copies version number and schema hash. Answers contain field ID, field type, label snapshot, value, display value, and answered time. Optional edit tokens are hashed.

Indexes support form, version, respondent, email, status, date, and unique reference queries. A partial unique `{ formId, dedupeKey }` index atomically enforces one-response rules under concurrency.

## AuditLog

Actor, action, resource type/ID, form, request ID, IP address, metadata, and timestamps.

## RefreshToken

User, SHA-256 token hash, expiry TTL, and revocation timestamp. Raw refresh tokens are never stored.

## Consistency invariants

1. A form version belongs to one form and version numbers are unique per form.
2. Only drafts can change editable schema properties.
3. An active version is published and belongs to its form.
4. A submission references one exact readable version and copies its hash.
5. Field IDs and per-field option values are unique.
6. Conditional references exist in the same schema and contain no cycles.
7. Revision compare-and-swap prevents stale draft overwrites.
8. A response is never silently migrated to another version.
