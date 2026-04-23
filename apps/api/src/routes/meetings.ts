import { Router } from "express";
import type { Db } from "../lib/db.js";
import type { AuthedRequest } from "../lib/http.js";
import { requireAuth } from "../lib/http.js";
import { newId } from "../lib/ids.js";
import { z } from "zod";
import type multer from "multer";
import { createTranscriber } from "../lib/transcription/index.js";

function assertMember(db: Db, workspaceId: string, userId: string) {
  const row = db
    .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as any;
  return Boolean(row);
}

export function meetingsRouter({ db, upload }: { db: Db; upload: multer.Multer }) {
  const r = Router();
  r.use(requireAuth);

  r.get("/", (req, res) => {
    const workspaceId = String(req.query.workspaceId ?? "");
    if (!workspaceId) return res.status(400).json({ error: "missing_workspaceId" });
    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, workspaceId, userId)) return res.status(403).json({ error: "forbidden" });

    const rows = db
      .prepare(
        "SELECT id, workspace_id, folder_id, title, starts_at, ends_at, rough_notes_md, enhanced_notes_md, template_id, created_at, updated_at FROM meetings WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC"
      )
      .all(workspaceId) as any[];

    return res.json({
      meetings: rows.map((m) => ({
        id: m.id,
        workspaceId: m.workspace_id,
        folderId: m.folder_id,
        title: m.title,
        startsAt: m.starts_at,
        endsAt: m.ends_at,
        roughNotesMd: m.rough_notes_md,
        enhancedNotesMd: m.enhanced_notes_md,
        templateId: m.template_id,
        createdAt: m.created_at,
        updatedAt: m.updated_at
      }))
    });
  });

  r.post("/", (req, res) => {
    const body = z
      .object({ workspaceId: z.string().min(1), folderId: z.string().min(1).nullable().optional(), title: z.string().min(1) })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, body.data.workspaceId, userId)) return res.status(403).json({ error: "forbidden" });

    const id = newId();
    const now = Date.now();
    db.prepare(
      "INSERT INTO meetings (id, workspace_id, folder_id, title, rough_notes_md, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, '', ?, ?, ?)"
    ).run(id, body.data.workspaceId, body.data.folderId ?? null, body.data.title, userId, now, now);
    return res.json({ id });
  });

  r.get("/:id", (req, res) => {
    const meetingId = String(req.params.id);
    const meeting = db
      .prepare("SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL")
      .get(meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    const transcript = db
      .prepare("SELECT id FROM transcripts WHERE meeting_id = ? ORDER BY created_at DESC LIMIT 1")
      .get(meetingId) as any;
    const segments = transcript
      ? (db
          .prepare(
            "SELECT id, start_ms, end_ms, speaker, text FROM transcript_segments WHERE transcript_id = ? ORDER BY start_ms ASC"
          )
          .all(transcript.id) as any[])
      : [];

    return res.json({
      meeting: {
        id: meeting.id,
        workspaceId: meeting.workspace_id,
        folderId: meeting.folder_id,
        title: meeting.title,
        startsAt: meeting.starts_at,
        endsAt: meeting.ends_at,
        roughNotesMd: meeting.rough_notes_md,
        enhancedNotesMd: meeting.enhanced_notes_md,
        enhancedNotesJson: meeting.enhanced_notes_json ? JSON.parse(meeting.enhanced_notes_json) : null,
        templateId: meeting.template_id,
        createdAt: meeting.created_at,
        updatedAt: meeting.updated_at
      },
      transcript: { segments: segments.map((s) => ({ id: s.id, startMs: s.start_ms, endMs: s.end_ms, speaker: s.speaker, text: s.text })) }
    });
  });

  r.patch("/:id", (req, res) => {
    const meetingId = String(req.params.id);
    const body = z
      .object({
        title: z.string().min(1).optional(),
        roughNotesMd: z.string().optional(),
        templateId: z.string().min(1).nullable().optional()
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const meeting = db.prepare("SELECT id, workspace_id FROM meetings WHERE id = ? AND deleted_at IS NULL").get(meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    const now = Date.now();
    const current = db.prepare("SELECT title, rough_notes_md, template_id FROM meetings WHERE id = ?").get(meetingId) as any;
    const title = body.data.title ?? String(current.title);
    const rough = body.data.roughNotesMd ?? String(current.rough_notes_md);
    const templateId = body.data.templateId === undefined ? current.template_id : body.data.templateId;

    db.prepare("UPDATE meetings SET title = ?, rough_notes_md = ?, template_id = ?, updated_at = ? WHERE id = ?").run(
      title,
      rough,
      templateId,
      now,
      meetingId
    );
    return res.json({ ok: true });
  });

  r.post("/:id/audio", upload.single("audio"), async (req, res) => {
    const meetingId = String(req.params.id);
    const file = (req as any).file as { path: string } | undefined;
    if (!file) return res.status(400).json({ error: "missing_audio" });

    const meeting = db.prepare("SELECT id, workspace_id FROM meetings WHERE id = ? AND deleted_at IS NULL").get(meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    const transcriptId = newId();
    const now = Date.now();
    db.prepare("INSERT INTO transcripts (id, meeting_id, source, language, created_at) VALUES (?, ?, ?, ?, ?)").run(
      transcriptId,
      meetingId,
      "local_whispercpp",
      null,
      now
    );

    // Respond quickly so mobile clients don't time out on long transcriptions.
    res.json({ ok: true, transcriptId });

    // Run transcription asynchronously (best-effort).
    setImmediate(async () => {
      try {
        const transcriber = createTranscriber();
        const result = await transcriber.transcribeFile(file.path);

        db.prepare("UPDATE transcripts SET language = ? WHERE id = ?").run(result.language ?? null, transcriptId);

        const insertSeg = db.prepare(
          "INSERT INTO transcript_segments (id, transcript_id, start_ms, end_ms, speaker, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        );
        db.transaction(() => {
          for (const seg of result.segments) {
            insertSeg.run(newId(), transcriptId, seg.startMs, seg.endMs, seg.speaker ?? null, seg.text, Date.now());
          }
        })();
      } catch (e: any) {
        const message = String(e?.message ?? e);
        try {
          db.prepare(
            "INSERT INTO transcript_segments (id, transcript_id, start_ms, end_ms, speaker, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).run(newId(), transcriptId, 0, 0, null, `[transcription failed] ${message}`, Date.now());
        } catch {
          // ignore: best-effort
        }
      }
    });

    return;
  });

  return r;
}
