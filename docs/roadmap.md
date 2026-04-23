# Roadmap

## Phase 0 — MVP (this repo)
- Local auth
- Meetings CRUD + live editor
- Audio recording + transcript ingestion
- “Notes + transcript” AI enhancement
- Template-based outputs
- Search (FTS)
- Slack integration (connect + post summary)
- Team workspaces + folders (local-only)
- Privacy-first sharing defaults

## Phase 1 — Packaging & Reliability
- Package Node API as Tauri sidecar
- OS keychain for secrets (OpenAI key, Slack tokens)
- Background transcription queue + retries
- Crash-safe autosave + journaling improvements
- Streaming enhancement output

## Phase 2 — Optional Sync (Postgres)
- Cloud service + Postgres schema
- Account/workspace sync + device linking
- Conflict resolution + offline-first sync
- Role-based access control (owner/admin/member/guest)

## Phase 3 — Integrations & Workflow
- Google Calendar / Microsoft Calendar imports
- Notion / Confluence export
- Jira / Linear action item sync
- Email follow-up drafts

## Phase 4 — Advanced AI
- Per-workspace templates + style guides
- Knowledge base across meetings
- “Ask across workspace” retrieval
- Speaker diarization (local) and meeting analytics

