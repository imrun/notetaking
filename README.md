# AI Meeting Notepad

Local-first meeting notes app:
- Take rough notes during a meeting
- Record audio locally and generate a transcript
- Turn “notes + transcript” into structured notes (summary, action items, decisions, follow-ups)
- Search across meetings + transcript (SQLite FTS5)

This repo is an MVP built primarily for local development.

## Demo login (after seed)
- Email: `demo@local`
- Password: `demo12345`

## Stack
- UI: React + TypeScript + Tailwind + shadcn/ui-style components (Vite dev server)
- Desktop shell: Tauri (optional; UI can run in the browser during dev)
- API: Node + TypeScript (Express)
- DB: SQLite (better-sqlite3) + FTS5
- AI: OpenAI (optional; falls back to placeholders without a key)
- Transcription: whisper.cpp (optional; falls back to mock transcript without setup)

## Requirements
- Node.js (LTS recommended)
- (macOS) Xcode Command Line Tools for native Node deps: `xcode-select --install`
- Optional (real transcription): whisper.cpp + `ffmpeg`

## Quickstart (local dev)

1) Install dependencies
```bash
cd NoteTaking
npm install
```

2) Configure API environment
```bash
cp NoteTaking/apps/api/.env.example NoteTaking/apps/api/.env
```

Optional:
- Set `OPENAI_API_KEY` in `apps/api/.env` to enable real `/ai/*`

3) Install API + shared package deps (repo is not a single npm workspace)
```bash
cd NoteTaking/packages/shared
npm install
npm run build

cd NoteTaking/apps/api
npm install
```

4) Seed + start the API (defaults to `http://127.0.0.1:4321`)
```bash
cd NoteTaking/apps/api
npm run seed
npm run dev
```

5) Start the UI (Vite dev server)
```bash
cd NoteTaking/apps/desktop
npm install
npm run dev
```

Open `http://localhost:1420`.

## Transcription (whisper.cpp)

By default the API uses a mock transcript. To enable real transcription:

1) Download whisper.cpp

Option A: clone it next to this repo (recommended):
```bash
cd NoteTaking
git clone https://github.com/ggml-org/whisper.cpp.git
```

Option B: add it as a submodule (for contributors who want it pinned):
```bash
cd NoteTaking
git submodule add https://github.com/ggml-org/whisper.cpp.git whisper.cpp
git submodule update --init --recursive
```

2) Build whisper.cpp (creates `build/bin/whisper-cli`)
```bash
cd NoteTaking/whisper.cpp
cmake -B build
cmake --build build -j
```

3) Download a model (multilingual example)
```bash
cd NoteTaking/whisper.cpp
bash ./models/download-ggml-model.sh small
```

4) Install ffmpeg (needed for non-WAV uploads like `.webm`)
```bash
brew install ffmpeg
```

5) Set env vars in `apps/api/.env`
```env
WHISPERCPP_BIN=NoteTaking/whisper.cpp/build/bin/whisper-cli
WHISPERCPP_MODEL=NoteTaking/whisper.cpp/models/ggml-small.bin
```

Restart the API. Audio uploads return immediately; the transcript appears after processing.

## Tauri
Tauri scaffolding exists under `apps/desktop/src-tauri`.

To run the native desktop shell (requires Rust + Tauri prerequisites installed):
```bash
cd NoteTaking/apps/desktop
npm run tauri:dev
```

## Using the API from Android

See `apps/api/README.md` for endpoint details.

Quick notes:
- Android Emulator base URL: `http://10.0.2.2:4321`
- Physical device: `http://<your-mac-lan-ip>:4321` (same Wi‑Fi; allow firewall)

## MVP Features Map
- Auth: `apps/api/src/routes/auth.ts`
- Workspaces/folders: `apps/api/src/routes/workspaces.ts`
- Meetings CRUD + audio ingest: `apps/api/src/routes/meetings.ts`
- AI enhance/chat: `apps/api/src/routes/ai.ts`
- Search: `apps/api/src/routes/search.ts`
- Slack (stub): `apps/api/src/routes/slack.ts`
- Prompts: `packages/prompts/default.json`


## Notes / Limitations (MVP)
- Slack OAuth + posting is stubbed (audit record only).
- The API is built around local SQLite + local file uploads; it is not “Vercel serverless” friendly as-is.
- The UI expects the API at `http://127.0.0.1:4321` by default.
