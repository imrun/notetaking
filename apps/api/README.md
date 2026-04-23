# AI Meeting Notepad API

Local-first REST API used by the desktop app. You can also call it from an Android app.

## Run (dev)

```bash
cd /Users/MacBook/Desktop/Ranjan/NoteTaking/apps/api
cp .env.example .env
npm install
npm run seed
npm run dev
```

API default: `http://127.0.0.1:4321`

Health check: `GET /health` → `{ ok: true }`

Demo login (after `npm run seed`):
- Email: `demo@local`
- Password: `demo12345`

## Environment

Set these in `/Users/MacBook/Desktop/Ranjan/NoteTaking/apps/api/.env`:

- `PORT` (default `4321`)
- `DATABASE_PATH` (default `./.local/ainote.sqlite`)
- `JWT_SECRET` (dev default is fine locally)
- `APP_ORIGIN` (CORS allowlist; default `http://localhost:1420`)
- `OPENAI_API_KEY` (optional; enables real `/ai/*` behavior)
- `WHISPERCPP_BIN` + `WHISPERCPP_MODEL` (optional; enables real audio transcription)

### Real transcription (whisper.cpp)

If you set `WHISPERCPP_BIN`, you must also set `WHISPERCPP_MODEL`:

```env
WHISPERCPP_BIN=/Users/MacBook/Desktop/Ranjan/NoteTaking/whisper.cpp/build/bin/whisper-cli
WHISPERCPP_MODEL=/Users/MacBook/Desktop/Ranjan/NoteTaking/whisper.cpp/models/ggml-small.en.bin
```

Notes:
- The API converts non-`.wav` uploads to `wav` (16kHz mono) using `ffmpeg`. Install it with `brew install ffmpeg`.
- If `WHISPERCPP_*` are not set, the API returns a mock transcript (for MVP/dev).

## Auth

All routes except `/health` and `/auth/*` require:

`Authorization: Bearer <accessToken>`

## Android notes

- Use `http://10.0.2.2:4321` from the Android Emulator to reach your Mac’s localhost.
- On a physical device, use your Mac’s LAN IP (and ensure firewall allows the port).
- CORS does not apply to native Android HTTP clients, but it *does* apply if you load the API from a WebView/browser. If needed, set `APP_ORIGIN` accordingly.

## Endpoints

### `POST /auth/register`

Body:
```json
{ "email": "user@example.com", "name": "User", "password": "min8chars" }
```

Response:
```json
{ "accessToken": "...", "user": { "id": "...", "email": "...", "name": "..." } }
```

### `POST /auth/login`

Body:
```json
{ "email": "demo@local", "password": "demo12345" }
```

Response:
```json
{ "accessToken": "...", "user": { "id": "...", "email": "...", "name": "..." } }
```

### `GET /workspaces`

Response:
```json
{ "workspaces": [ { "id": "...", "name": "...", "role": "owner|admin|member" } ] }
```

### `GET /workspaces/:workspaceId/folders`

Response:
```json
{ "folders": [ { "id": "...", "name": "...", "createdAt": 0 } ] }
```

### `POST /workspaces/:workspaceId/folders`

Body:
```json
{ "name": "Engineering" }
```

Response:
```json
{ "id": "..." }
```

### `GET /meetings?workspaceId=...`

Response:
```json
{ "meetings": [ { "id": "...", "workspaceId": "...", "folderId": null, "title": "...", "roughNotesMd": "", "enhancedNotesMd": null, "templateId": null, "createdAt": 0, "updatedAt": 0 } ] }
```

### `POST /meetings`

Body:
```json
{ "workspaceId": "...", "folderId": null, "title": "Weekly Sync" }
```

Response:
```json
{ "id": "..." }
```

### `GET /meetings/:meetingId`

Response:
```json
{
  "meeting": { "id": "...", "title": "...", "roughNotesMd": "", "enhancedNotesMd": null, "enhancedNotesJson": null },
  "transcript": { "segments": [ { "id": "...", "startMs": 0, "endMs": 0, "speaker": null, "text": "..." } ] }
}
```

### `PATCH /meetings/:meetingId`

Body (any subset):
```json
{ "title": "New title", "roughNotesMd": "notes...", "templateId": null }
```

Response:
```json
{ "ok": true }
```

### `POST /meetings/:meetingId/audio`

Multipart form upload:
- field name: `audio`
- file: your recorded audio (`.webm` / `.m4a` / `.wav`, etc.)

Response:
```json
{ "ok": true, "transcriptId": "..." }
```

Transcription runs asynchronously (to avoid mobile socket timeouts). Poll `GET /meetings/:meetingId` until `transcript.segments` is populated.

### `GET /templates?workspaceId=...`

Response:
```json
{ "templates": [ { "id": "...", "workspaceId": null, "name": "...", "schemaJson": {}, "promptId": "default" } ] }
```

### `POST /templates`

Body:
```json
{ "workspaceId": "...", "name": "Standup", "description": "Optional", "schemaJson": {}, "promptId": "default" }
```

Response:
```json
{ "id": "..." }
```

### `POST /ai/enhance`

Body:
```json
{ "meetingId": "...", "templateId": null }
```

Response:
```json
{ "enhancedJson": {}, "enhancedMd": "..." }
```

### `POST /ai/chat`

Body:
```json
{ "meetingId": "...", "message": "What are the action items?" }
```

Response:
```json
{ "reply": "..." }
```

### `GET /search?workspaceId=...&q=...`

Response:
```json
{ "results": [ { "kind": "meeting|transcript", "meetingId": "...", "...": "..." } ] }
```

### Slack (stubbed)

- `GET /slack/connect?workspaceId=...` returns TODO info
- `POST /slack/postSummary` creates an audit record (does not actually post)

## Common errors

- `401 { "error": "missing_token" }`: you forgot `Authorization: Bearer ...`
- `401 { "error": "invalid_token" }`: access token invalid/expired
- `403 { "error": "forbidden" }`: user is not a workspace member
- `500 { "error": "transcription_failed" }`: whisper.cpp/ffmpeg/config issue
