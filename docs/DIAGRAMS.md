# Mermaid diagrams

## Version lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PUBLISHED: validate + publish
  DRAFT --> ARCHIVED
  PUBLISHED --> DEPRECATED: newer version becomes active
  PUBLISHED --> ARCHIVED: only when safe
  DEPRECATED --> ARCHIVED: only when safe
  note right of PUBLISHED
    Immutable.
    Cannot return to DRAFT.
  end note
```

## Form lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PUBLISHED
  PUBLISHED --> UNPUBLISHED
  UNPUBLISHED --> PUBLISHED
  PUBLISHED --> ARCHIVED
  UNPUBLISHED --> ARCHIVED
```

## Submission sequence

```mermaid
sequenceDiagram
  actor Respondent
  participant UI as React renderer
  participant API as Express API
  participant DB as MongoDB
  Respondent->>API: Open public form by slug
  API->>DB: Resolve form + active published version
  DB-->>API: Exact schema and version ID
  API-->>UI: Schema, hash, version ID, openedAt
  UI-->>Respondent: Render dynamic form
  Respondent->>UI: Submit answers
  UI->>API: Answers + exact version ID
  API->>DB: Load that exact version
  API->>API: Evaluate conditional logic
  API->>API: Validate relevant answers
  API->>DB: Store submission with version + hash
  API-->>UI: Confirmation reference
```

## Version publication

```mermaid
sequenceDiagram
  actor Creator
  participant API as Express API
  participant Validator
  participant DB as MongoDB transaction
  Creator->>API: Publish draft
  API->>API: Check owner/manage permission
  API->>Validator: Validate IDs, fields, options, logic
  Validator-->>API: Valid schema
  API->>API: Generate deterministic SHA-256 hash
  API->>DB: Mark version PUBLISHED
  API->>DB: Deprecate previous active version
  API->>DB: Update activeVersionId
  API->>DB: Insert audit log
  DB-->>API: Commit transaction
  API-->>Creator: Published version
```
