import { Router } from "express";
import type { Db } from "../lib/db.js";
import { requireAuth } from "../lib/http.js";
import type { AuthedRequest } from "../lib/http.js";
import { z } from "zod";

function assertMember(db: Db, workspaceId: string, userId: string) {
  const row = db
    .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as any;
  return Boolean(row);
}

export function slackRouter({ db }: { db: Db }) {
  const r = Router();
  r.use(requireAuth);

  // MVP: stubs (OAuth + posting require Slack app config).
  r.get("/connect", (req, res) => {
    const workspaceId = String(req.query.workspaceId ?? "");
    const userId = (req as AuthedRequest).userId;
    if (!workspaceId) return res.status(400).json({ error: "missing_workspaceId" });
    if (!assertMember(db, workspaceId, userId)) return res.status(403).json({ error: "forbidden" });
    return res.json({
      todo:
        "Create a Slack app, set SLACK_CLIENT_ID/SECRET/REDIRECT_URI, then implement OAuth here."
    });
  });

  r.post("/postSummary", (req, res) => {
    const body = z
      .object({
        meetingId: z.string().min(1),
        channel: z.string().min(1)
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const meeting = db.prepare("SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL").get(body.data.meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });
    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    // TODO: call Slack API using stored tokens; for MVP we just create an audit record.
    db.prepare("INSERT INTO shares (id, meeting_id, kind, destination, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
      crypto.randomUUID(),
      meeting.id,
      "slack",
      body.data.channel,
      userId,
      Date.now()
    );
    return res.json({ ok: true, posted: false, message: "Slack posting is stubbed in MVP. Audit record created." });
  });

  return r;
}

