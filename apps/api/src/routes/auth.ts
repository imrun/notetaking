import { Router } from "express";
import type { Db } from "../lib/db.js";
import { z } from "zod";
import { hashPassword, signAccessToken, verifyPassword } from "../lib/auth.js";
import { newId } from "../lib/ids.js";

export function authRouter({ db }: { db: Db }) {
  const r = Router();

  r.post("/register", async (req, res) => {
    const body = z
      .object({ email: z.string().email(), name: z.string().min(1), password: z.string().min(8) })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(body.data.email) as any;
    if (exists) return res.status(409).json({ error: "email_taken" });

    const userId = newId();
    const now = Date.now();
    const pwHash = await hashPassword(body.data.password);
    db.prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
      userId,
      body.data.email,
      body.data.name,
      pwHash,
      now
    );

    const wsId = newId();
    db.prepare("INSERT INTO workspaces (id, name, created_by, created_at) VALUES (?, ?, ?, ?)").run(
      wsId,
      `${body.data.name}'s Workspace`,
      userId,
      now
    );
    db.prepare(
      "INSERT INTO workspace_members (workspace_id, user_id, role, created_at) VALUES (?, ?, ?, ?)"
    ).run(wsId, userId, "owner", now);

    const token = signAccessToken({ sub: userId, email: body.data.email });
    return res.json({ accessToken: token, user: { id: userId, email: body.data.email, name: body.data.name } });
  });

  r.post("/login", async (req, res) => {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const row = db.prepare("SELECT id, email, name, password_hash FROM users WHERE email = ?").get(body.data.email) as any;
    if (!row) return res.status(401).json({ error: "invalid_credentials" });
    if (String(row.password_hash) === "DISABLED_SEED_LOGIN") return res.status(401).json({ error: "seed_user_disabled" });

    const ok = await verifyPassword(String(row.password_hash), body.data.password);
    if (!ok) return res.status(401).json({ error: "invalid_credentials" });

    const token = signAccessToken({ sub: String(row.id), email: String(row.email) });
    return res.json({ accessToken: token, user: { id: row.id, email: row.email, name: row.name } });
  });

  return r;
}

