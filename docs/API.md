# FormFlow REST API

Base URL: `/api/v1`. JSON success responses use `{ "success": true, "data": ... }`. Failures use:

```json
{
  "success": false,
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "This draft was modified in another session.",
    "details": []
  }
}
```

Protected routes require `Authorization: Bearer <accessToken>`. Refresh tokens are HTTP-only cookies.

## Authentication

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | Register a creator |
| POST | `/auth/login` | Login and set refresh cookie |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/auth/me` | Current user |

## Forms and versions

| Method | Route | Description |
|---|---|---|
| POST | `/forms` | Create form and version 1 |
| GET | `/forms` | Paginated owned/collaborating forms |
| GET/PATCH | `/forms/:formId` | Read/update form metadata and settings |
| POST | `/forms/:formId/archive` | Soft archive |
| POST | `/forms/:formId/unpublish` | Stop public access and responses |
| DELETE | `/forms/:formId` | Safe delete request; implemented as archival |
| GET | `/forms/:formId/versions` | Version history with response counts |
| POST | `/forms/:formId/versions` | Clone selected/latest version into next draft |
| GET/PATCH | `/forms/:formId/versions/:versionId` | Read or revision-save a draft |
| POST | `/forms/:formId/versions/:versionId/publish` | Atomically publish |
| POST | `/forms/:formId/versions/:versionId/archive` | Archive a safe inactive version |
| GET | `/forms/:formId/versions/compare?from=&to=` | Semantic comparison |

List endpoints accept `page`, `limit`, `search`, and relevant status/version/date filters.

## Public forms

| Method | Route | Description |
|---|---|---|
| GET | `/public/forms/:slug` | Resolve active schema and opened timestamp |
| POST | `/public/forms/:slug/submissions` | Validate/store against supplied version |
| POST | `/public/forms/:slug/drafts` | Save in-progress response when enabled |
| GET | `/public/submissions/:reference/confirmation` | Receipt metadata |

Submission body:

```json
{
  "formVersionId": "ObjectId",
  "openedAt": "2026-06-20T10:00:00.000Z",
  "respondentEmail": "optional@example.com",
  "answers": [{ "fieldId": "field_email", "value": "ada@example.com" }]
}
```

## Submission management

| Method | Route | Description |
|---|---|---|
| GET | `/forms/:formId/submissions` | Search/filter submissions |
| GET | `/forms/:formId/submissions/:submissionId` | Submission details |
| GET | `/forms/:formId/submissions/export?versionId=` | Version-specific CSV |
| GET | `/forms/:formId/submissions/statistics` | Operational summary |
| PATCH | `/submissions/:submissionId` | Edit with owner auth or `x-edit-token` |
| POST | `/submissions/:submissionId/withdraw` | Withdraw response |

## Collaborators

| Method | Route | Description |
|---|---|---|
| GET | `/forms/:formId/collaborators` | List collaborators |
| POST | `/forms/:formId/collaborators` | Add/update permission |
| PATCH | `/forms/:formId/collaborators/:userId` | Update permission |
| DELETE | `/forms/:formId/collaborators/:userId` | Remove collaborator |

Permissions are `VIEW`, `EDIT`, and `MANAGE`.

## Admin

| Method | Route | Description |
|---|---|---|
| GET | `/admin/users` | Users |
| PATCH | `/admin/users/:userId/status` | Enable/disable |
| PATCH | `/admin/users/:userId/role` | Change role |
| GET | `/admin/forms` | All forms |
| PATCH | `/admin/forms/:formId/status` | Moderate status |
| GET | `/admin/audit-logs` | Paginated audit trail |
| GET | `/admin/statistics` | Platform counts |

Common codes include `FORM_NOT_FOUND`, `VERSION_NOT_FOUND`, `FORM_NOT_PUBLISHED`, `PUBLISHED_VERSION_IMMUTABLE`, `VERSION_CONFLICT`, `INVALID_FORM_SCHEMA`, `INVALID_FIELD_REFERENCE`, `CIRCULAR_CONDITIONAL_LOGIC`, `FORM_VALIDATION_FAILED`, `DUPLICATE_RESPONSE`, and `UNAUTHORIZED_FORM_ACCESS`.
