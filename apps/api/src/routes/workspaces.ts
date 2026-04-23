import { Router } from "express";
import type { Db } from "../lib/db.js";
import { requireAuth } from "../lib/http.js";
import type { AuthedRequest } from "../lib/http.js";
import { z } from "zod";
import { newId } from "../lib/ids.js";

export function workspacesRouter({ db }: { db: Db }) {
  const r = Router();
  r.use(requireAuth);

  r.get("/", (req, res) => {
    const userId = (req as AuthedRequest).userId;
    const rows = db
      .prepare(
        `SELECT w.id, w.name, wm.role
         FROM workspaces w
         JOIN workspace_members wm ON wm.workspace_id = w.id
         WHERE wm.user_id = ?
         ORDER BY w.created_at ASC`
      )
      .all(userId) as any[];
    return res.json({ workspaces: rows.map((w) => ({ id: w.id, name: w.name, role: w.role })) });
  });

  r.get("/:id/folders", (req, res) => {
    const workspaceId = String(req.params.id);
    const userId = (req as AuthedRequest).userId;
    const member = db
      .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
      .get(workspaceId, userId) as any;
    if (!member) return res.status(403).json({ error: "forbidden" });

    const rows = db.prepare("SELECT id, name, created_at FROM folders WHERE workspace_id = ? ORDER BY name ASC").all(workspaceId) as any[];
    return res.json({ folders: rows.map((f) => ({ id: f.id, name: f.name, createdAt: f.created_at })) });
  });

  r.post("/:id/folders", (req, res) => {
    const workspaceId = String(req.params.id);
    const userId = (req as AuthedRequest).userId;
    const member = db
      .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
      .get(workspaceId, userId) as any;
    if (!member) return res.status(403).json({ error: "forbidden" });

    const body = z.object({ name: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });
    const id = newId();
    db.prepare("INSERT INTO folders (id, workspace_id, name, created_at) VALUES (?, ?, ?, ?)").run(
      id,
      workspaceId,
      body.data.name,
      Date.now()
    );
    return res.json({ id });
  });

  return r;
}

