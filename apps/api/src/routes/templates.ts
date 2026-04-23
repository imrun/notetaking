import { Router } from "express";
import type { Db } from "../lib/db.js";
import { requireAuth } from "../lib/http.js";
import type { AuthedRequest } from "../lib/http.js";
import { z } from "zod";
import { newId } from "../lib/ids.js";

function assertMember(db: Db, workspaceId: string, userId: string) {
  const row = db
    .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as any;
  return Boolean(row);
}

export function templatesRouter({ db }: { db: Db }) {
  const r = Router();
  r.use(requireAuth);

  r.get("/", (req, res) => {
    const workspaceId = String(req.query.workspaceId ?? "");
    if (!workspaceId) return res.status(400).json({ error: "missing_workspaceId" });
    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, workspaceId, userId)) return res.status(403).json({ error: "forbidden" });

    const rows = db
      .prepare(
        "SELECT id, workspace_id, name, description, schema_json, prompt_id, created_at FROM templates WHERE workspace_id = ? OR workspace_id IS NULL ORDER BY workspace_id IS NULL DESC, name ASC"
      )
      .all(workspaceId) as any[];
    return res.json({
      templates: rows.map((t) => ({
        id: t.id,
        workspaceId: t.workspace_id,
        name: t.name,
        description: t.description,
        schemaJson: JSON.parse(t.schema_json),
        promptId: t.prompt_id,
        createdAt: t.created_at
      }))
    });
  });

  r.post("/", (req, res) => {
    const body = z
      .object({
        workspaceId: z.string().min(1),
        name: z.string().min(1),
        description: z.string().optional(),
        schemaJson: z.unknown(),
        promptId: z.string().min(1)
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });
    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, body.data.workspaceId, userId)) return res.status(403).json({ error: "forbidden" });

    const id = newId();
    db.prepare(
      "INSERT INTO templates (id, workspace_id, name, description, schema_json, prompt_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(
      id,
      body.data.workspaceId,
      body.data.name,
      body.data.description ?? null,
      JSON.stringify(body.data.schemaJson),
      body.data.promptId,
      Date.now()
    );

    return res.json({ id });
  });

  return r;
}

