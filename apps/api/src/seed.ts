import "dotenv/config";
import { env } from "./env.js";
import { createDb } from "./lib/db.js";
import { runMigrations } from "./lib/migrate.js";
import { newId } from "./lib/ids.js";
import { hashPassword } from "./lib/auth.js";

async function main() {
  const db = createDb(env.DATABASE_PATH);
  runMigrations(db);

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get("demo@local") as any;
  if (existing) {
    // eslint-disable-next-line no-console
    console.log("Seed already applied.");
    return;
  }

  const now = Date.now();
  const userId = newId();
  const wsId = newId();

  const passwordHash = await hashPassword("demo12345");

  db.transaction(() => {
    db.prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
      userId,
      "demo@local",
      "Demo User",
      passwordHash,
      now
    );
    db.prepare("INSERT INTO workspaces (id, name, created_by, created_at) VALUES (?, ?, ?, ?)").run(
      wsId,
      "Demo Workspace",
      userId,
      now
    );
    db.prepare(
      "INSERT INTO workspace_members (workspace_id, user_id, role, created_at) VALUES (?, ?, ?, ?)"
    ).run(wsId, userId, "owner", now);

    const templateId = newId();
    db.prepare(
      "INSERT INTO templates (id, workspace_id, name, description, schema_json, prompt_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(
      templateId,
      null,
      "Default meeting notes",
      "Summary, decisions, action items, follow-ups",
      JSON.stringify({
        title: "string",
        summary: "string",
        decisions: [{ decision: "string", rationale: "string?" }],
        actionItems: [{ owner: "string?", item: "string", due: "string?" }],
        followUps: [{ item: "string", when: "string?" }],
        notes: [{ heading: "string", bullets: ["string"] }]
      }),
      "default",
      now
    );

    const meetingId = newId();
    db.prepare(
      "INSERT INTO meetings (id, workspace_id, folder_id, title, starts_at, ends_at, rough_notes_md, template_id, created_by, created_at, updated_at) VALUES (?, ?, NULL, ?, NULL, NULL, ?, ?, ?, ?, ?)"
    ).run(
      meetingId,
      wsId,
      "Demo: Launch sync",
      "- Timeline: aim for end of month\n- Risks: analytics instrumentation\n- Ask: confirm support coverage",
      templateId,
      userId,
      now,
      now
    );
  })();

  // eslint-disable-next-line no-console
  console.log("Seed applied. Login: demo@local / demo12345");
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});

