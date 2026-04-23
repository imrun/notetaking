# AI Meeting Notepad (MVP) — Architecture

## Goals (MVP)
- Desktop-first meeting notepad: fast typing + background audio capture (no visible bot).
- “Your notes + transcript” enhancement: AI turns rough notes + transcript context into polished structured output.
- Local-first by default: SQLite on-device, privacy-first sharing defaults.
- Optional sync: Postgres-backed cloud (future) without blocking local use.

## High-level Components
### 1) Desktop App (Tauri + React + TS)
- **UI**: React + Tailwind + shadcn/ui.
- **Local capture**:
  - Rough notes editor (offline-capable).
  - Audio recording controls (start/pause/stop), running locally.
- **Local API client**: calls the Node API for auth, CRUD, search, AI, and transcription jobs.
- **State**: lightweight (React Query) with optimistic updates.

### 2) Local Node API (TypeScript)
Runs on `127.0.0.1` during development; production can be packaged as a Tauri sidecar (later).

Responsibilities:
- Auth & sessions (local accounts for MVP).
- SQLite access (single-writer, transactional).
- Meeting CRUD + templates + folders/workspaces + sharing.
- Transcript ingestion + storage.
- AI endpoints (note enhancement + chat).
- Slack integration endpoints (OAuth + posting summaries).
- Transcription abstraction (whisper.cpp adapter).

### 3) Local Database (SQLite)
- Single local DB file per user profile.
- Full-text search via **FTS5** (meetings, notes, transcript segments).
- Migrations tracked in a `migrations` table.

### 4) Transcription Service (whisper.cpp abstraction)
Interface-based design:
- `WhisperCppTranscriber`: runs a local binary (path configurable) on recorded audio files.
- `MockTranscriber`: deterministic fake transcript for dev/tests.

### 5) OpenAI (Enhancement + Chat)
- **Enhancement**: converts rough notes + transcript context into structured notes.
- **Chat over context**: Q&A grounded on meeting notes + transcript.
- Prompts are versioned in-repo under `packages/prompts/`.

### 6) Optional Sync (Postgres) — Future
- Cloud service + Postgres (workspace sharing, multi-device sync).
- Uses the same logical schema as SQLite (with minor type differences).
- Not required for MVP runtime; designed as a later add-on.

## Data Flow
### A) Live meeting
1. User starts a meeting (or opens existing).
2. UI writes rough notes continuously (autosave).
3. Audio capture records to a local file (chunked).
4. UI enqueues transcription job for completed chunks.
5. Node API transcribes chunks -> stores transcript segments -> updates UI via polling.

### B) AI note enhancement (“notes + transcript”)
1. UI requests enhancement with a selected template (or default).
2. Node API builds context:
   - rough notes (latest)
   - transcript summary window (or full transcript if small)
   - meeting metadata + attendees
3. Node API calls OpenAI and returns a structured JSON result + rendered Markdown.
4. UI displays enhanced output and allows saving as a revision.

### C) Search
- UI calls `/search?q=...`
- API queries FTS5 across meetings, notes, transcript segments.
- UI shows ranked results grouped by meeting.

### D) Slack “share”
1. User connects Slack workspace via OAuth (MVP: single workspace).
2. User chooses channel; defaults are private/unshared.
3. API posts enhanced summary/action items to Slack.
4. API stores share record with audit fields.

## Security & Privacy (MVP)
- Local-first defaults:
  - meetings private to the local user by default
  - workspace/folder sharing is opt-in
- Secrets:
  - OpenAI API key stored in OS keychain later; MVP uses `.env` for dev.
  - Slack tokens stored encrypted in SQLite (MVP: best-effort; upgrade later to keychain).
- Auth:
  - password hashing with Argon2
  - short-lived access token + refresh token

## Deployment Modes
### Development
- `apps/api` runs on localhost (Node).
- `apps/desktop` runs Tauri dev mode and targets the local API.

### Production (planned)
- Package the Node API as a Tauri sidecar process.
- Store SQLite db in app data directory.
- Optional: move DB access into Rust later for tighter packaging.

## Folder Structure (planned)
- `apps/desktop/` — Tauri + React UI
- `apps/api/` — Local Node API
- `packages/shared/` — shared types + validation schemas
- `packages/db/` — migrations + SQL helpers
- `packages/prompts/` — prompt templates + JSON schemas
- `docs/` — architecture + schema + roadmap

