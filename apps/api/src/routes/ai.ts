import { Router } from "express";
import type { Db } from "../lib/db.js";
import { requireAuth } from "../lib/http.js";
import type { AuthedRequest } from "../lib/http.js";
import { z } from "zod";
import { loadPrompt } from "../lib/prompts.js";
import { getOpenAI } from "../lib/openai.js";
import { EnhancedNotesSchema } from "@ainote/shared";
import { renderEnhancedNotesMarkdown } from "../lib/render.js";
import { newId } from "../lib/ids.js";

function assertMember(db: Db, workspaceId: string, userId: string) {
  const row = db
    .prepare("SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?")
    .get(workspaceId, userId) as any;
  return Boolean(row);
}

export function aiRouter({ db }: { db: Db }) {
  const r = Router();
  r.use(requireAuth);

  r.post("/enhance", async (req, res) => {
    const body = z.object({ meetingId: z.string().min(1), templateId: z.string().min(1).nullable().optional() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const meeting = db.prepare("SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL").get(body.data.meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    const templateId = body.data.templateId ?? meeting.template_id ?? null;
    const template = templateId
      ? (db.prepare("SELECT * FROM templates WHERE id = ?").get(templateId) as any)
      : null;

    const promptId = template?.prompt_id ?? "default";
    const prompt = loadPrompt(promptId);

    const transcriptText = (db
      .prepare(
        `SELECT ts.text FROM transcript_segments ts
         JOIN transcripts t ON t.id = ts.transcript_id
         WHERE t.meeting_id = ?
         ORDER BY ts.start_ms ASC
         LIMIT 300`
      )
      .all(body.data.meetingId) as any[])
      .map((r) => String(r.text))
      .join("\n");

    const openai = getOpenAI();
    const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
    const aiRunId = newId();
    const now = Date.now();
    db.prepare(
      "INSERT INTO ai_runs (id, meeting_id, template_id, kind, input_hash, model, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(aiRunId, meeting.id, templateId, "enhance", `${meeting.updated_at}:${promptId}`, model, "running", now, now);

    try {
      let enhancedJson: unknown;
      if (!openai) {
        enhancedJson = {
          title: meeting.title,
          summary: "Add `OPENAI_API_KEY` in `apps/api/.env` to enable real enhancement. This is a placeholder summary.",
          decisions: [],
          actionItems: [],
          followUps: [],
          notes: [
            { heading: "Rough notes", bullets: String(meeting.rough_notes_md || "").split("\n").filter(Boolean).slice(0, 20) },
            { heading: "Transcript (sample)", bullets: transcriptText.split("\n").filter(Boolean).slice(0, 10) }
          ]
        };
      } else {
        const completion = await openai.chat.completions.create({
          model,
          temperature: 0.2,
          messages: [
            { role: "system", content: prompt.system },
            {
              role: "user",
              content: prompt.enhanceUser
                .replace("{{MEETING_TITLE}}", String(meeting.title))
                .replace("{{ROUGH_NOTES}}", String(meeting.rough_notes_md || ""))
                .replace("{{TRANSCRIPT}}", transcriptText || "(no transcript yet)")
                .replace("{{TEMPLATE_SCHEMA}}", template?.schema_json ?? "{}")
            }
          ]
        });
        const text = completion.choices[0]?.message?.content ?? "";
        enhancedJson = JSON.parse(text);
      }

      const parsed = EnhancedNotesSchema.parse(enhancedJson);
      const md = renderEnhancedNotesMarkdown(parsed);

      db.transaction(() => {
        db.prepare("UPDATE meetings SET enhanced_notes_md = ?, enhanced_notes_json = ?, updated_at = ? WHERE id = ?").run(
          md,
          JSON.stringify(parsed),
          Date.now(),
          meeting.id
        );
        db.prepare(
          "INSERT INTO note_revisions (id, meeting_id, kind, content_md, content_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).run(newId(), meeting.id, "enhanced", md, JSON.stringify(parsed), userId, Date.now());

        db.prepare("UPDATE ai_runs SET status = ?, output_json = ?, output_md = ?, updated_at = ? WHERE id = ?").run(
          "succeeded",
          JSON.stringify(parsed),
          md,
          Date.now(),
          aiRunId
        );
      })();

      return res.json({ enhancedJson: parsed, enhancedMd: md });
    } catch (e: any) {
      db.prepare("UPDATE ai_runs SET status = ?, error = ?, updated_at = ? WHERE id = ?").run(
        "failed",
        String(e?.message ?? e),
        Date.now(),
        aiRunId
      );
      return res.status(500).json({ error: "enhance_failed", message: String(e?.message ?? e) });
    }
  });

  r.post("/chat", async (req, res) => {
    const body = z.object({ meetingId: z.string().min(1), message: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const meeting = db.prepare("SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL").get(body.data.meetingId) as any;
    if (!meeting) return res.status(404).json({ error: "not_found" });

    const userId = (req as AuthedRequest).userId;
    if (!assertMember(db, String(meeting.workspace_id), userId)) return res.status(403).json({ error: "forbidden" });

    const openai = getOpenAI();
    if (!openai) return res.json({ reply: "Set `OPENAI_API_KEY` to enable chat." });

    const prompt = loadPrompt("default");
    const transcriptText = (db
      .prepare(
        `SELECT ts.text FROM transcript_segments ts
         JOIN transcripts t ON t.id = ts.transcript_id
         WHERE t.meeting_id = ?
         ORDER BY ts.start_ms ASC
         LIMIT 200`
      )
      .all(body.data.meetingId) as any[])
      .map((r) => String(r.text))
      .join("\n");

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: prompt.chatSystem },
        {
          role: "user",
          content: `Meeting: ${meeting.title}\n\nRough notes:\n${meeting.rough_notes_md || ""}\n\nEnhanced notes:\n${meeting.enhanced_notes_md || ""}\n\nTranscript:\n${transcriptText || "(none)"}\n\nUser question:\n${body.data.message}`
        }
      ]
    });

    return res.json({ reply: completion.choices[0]?.message?.content ?? "" });
  });

  return r;
}

