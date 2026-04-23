import { Router } from "express";
import type { Db } from "../lib/db.js";
import { requireAuth } from "../lib/http.js";
import type { AuthedRequest } from "../lib/http.js";

function assertMember(db: Db, workspaceId: string, userId: string) {
  const row = db
    .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as any;
  return Boolean(row);
}

export function searchRouter({ db }: { db: Db }) {
  const r = Router();
  r.use(requireAuth);

  r.get("/", (req, res) => {
    const workspaceId = String(req.query.workspaceId ?? "");
    const q = String(req.query.q ?? "").trim();
    if (!workspaceId) return res.status(400).json({ error: "missing_workspaceId" });
    if (!q) return res.json({ results: [] });
    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, workspaceId, userId)) return res.status(403).json({ error: "forbidden" });

    const meetingRows = db
      .prepare(
        `SELECT meeting_id, snippet(meeting_fts, 0, '[', ']', '…', 10) as snippetTitle,
                snippet(meeting_fts, 1, '[', ']', '…', 10) as snippetRough,
                snippet(meeting_fts, 2, '[', ']', '…', 10) as snippetEnhanced
         FROM meeting_fts
         WHERE meeting_fts MATCH ?
         LIMIT 20`
      )
      .all(q) as any[];

    const transcriptRows = db
      .prepare(
        `SELECT meeting_id, snippet(transcript_fts, 0, '[', ']', '…', 12) as snippetText
         FROM transcript_fts
         WHERE transcript_fts MATCH ?
         LIMIT 20`
      )
      .all(q) as any[];

    // Filter by workspace
    const meetingIds = Array.from(
      new Set<string>([...meetingRows, ...transcriptRows].map((r: any) => String(r.meeting_id)))
    );
    if (meetingIds.length === 0) return res.json({ results: [] });

    const placeholders = meetingIds.map(() => "?").join(",");
    const allowed = db
      .prepare(
        `SELECT id FROM meetings WHERE id IN (${placeholders}) AND workspace_id = ? AND deleted_at IS NULL`
      )
      .all(...meetingIds, workspaceId) as any[];
    const allowedSet = new Set<string>(allowed.map((r: any) => String(r.id)));

    const results = [
      ...meetingRows
        .filter((r: any) => allowedSet.has(String(r.meeting_id)))
        .map((r: any) => ({
          kind: "meeting" as const,
          meetingId: r.meeting_id,
          title: r.snippetTitle,
          rough: r.snippetRough,
          enhanced: r.snippetEnhanced
        })),
      ...transcriptRows
        .filter((r: any) => allowedSet.has(String(r.meeting_id)))
        .map((r: any) => ({
          kind: "transcript" as const,
          meetingId: r.meeting_id,
          text: r.snippetText
        }))
    ];

    return res.json({ results });
  });

  return r;
}

