# Database Schema (SQLite MVP)

## Conventions
- IDs: `TEXT` (ULID) generated in API.
- Timestamps: `INTEGER` epoch ms.
- Soft delete: `deleted_at` nullable.

## Core
### `users`
- `id` PK
- `email` unique
- `name`
- `password_hash`
- `created_at`

### `sessions`
- `id` PK
- `user_id` FK users
- `refresh_token_hash`
- `created_at`, `expires_at`, `revoked_at`

### `workspaces`
- `id` PK
- `name`
- `created_by` FK users
- `created_at`

### `workspace_members`
- `workspace_id` FK workspaces
- `user_id` FK users
- `role` (owner|admin|member)
- `created_at`
- PK (`workspace_id`,`user_id`)

### `folders`
- `id` PK
- `workspace_id` FK workspaces
- `name`
- `created_at`

### `meetings`
- `id` PK
- `workspace_id` FK workspaces
- `folder_id` FK folders NULL
- `title`
- `starts_at`, `ends_at` NULL
- `rough_notes_md` (live editor buffer)
- `enhanced_notes_md` NULL (latest rendered output)
- `enhanced_notes_json` NULL (latest structured output)
- `template_id` FK templates NULL
- `created_by` FK users
- `created_at`, `updated_at`, `deleted_at`

### `note_revisions`
- `id` PK
- `meeting_id` FK meetings
- `kind` (rough|enhanced)
- `content_md`
- `content_json` NULL
- `created_by` FK users
- `created_at`

## Transcript
### `transcripts`
- `id` PK
- `meeting_id` FK meetings
- `source` (local_whispercpp|import)
- `language` NULL
- `created_at`

### `transcript_segments`
- `id` PK
- `transcript_id` FK transcripts
- `start_ms`, `end_ms`
- `speaker` NULL
- `text`
- `created_at`

## Templates & AI
### `templates`
- `id` PK
- `workspace_id` FK workspaces NULL (NULL = global)
- `name`
- `description` NULL
- `schema_json` (expected AI output schema)
- `prompt_id` (maps to `packages/prompts`)
- `created_at`

### `ai_runs`
- `id` PK
- `meeting_id` FK meetings
- `template_id` FK templates NULL
- `kind` (enhance|chat)
- `input_hash` (dedupe)
- `model`
- `status` (queued|running|succeeded|failed)
- `output_json` NULL
- `output_md` NULL
- `error` NULL
- `created_at`, `updated_at`

## Slack + Sharing
### `slack_connections`
- `id` PK
- `workspace_id` FK workspaces
- `team_id`
- `team_name`
- `access_token_enc` (MVP: base64/placeholder)
- `created_at`

### `shares`
- `id` PK
- `meeting_id` FK meetings
- `kind` (slack)
- `destination` (channel id, etc.)
- `created_by` FK users
- `created_at`

## Search (FTS5)
- `meeting_fts(title, rough_notes_md, enhanced_notes_md, meeting_id UNINDEXED)`
- `transcript_fts(text, meeting_id UNINDEXED, segment_id UNINDEXED)`

Triggers keep FTS in sync on insert/update/delete.

