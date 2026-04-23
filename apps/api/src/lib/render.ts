import type { EnhancedNotes } from "@ainote/shared";

export function renderEnhancedNotesMarkdown(en: EnhancedNotes): string {
  const lines: string[] = [];
  lines.push(`# ${en.title}`);
  lines.push("");
  lines.push(`## Summary`);
  lines.push(en.summary);
  lines.push("");

  if (en.decisions.length) {
    lines.push("## Decisions");
    for (const d of en.decisions) {
      lines.push(`- ${d.decision}${d.rationale ? ` — ${d.rationale}` : ""}`);
    }
    lines.push("");
  }

  if (en.actionItems.length) {
    lines.push("## Action Items");
    for (const a of en.actionItems) {
      const owner = a.owner ? `**${a.owner}**: ` : "";
      const due = a.due ? ` _(due: ${a.due})_` : "";
      lines.push(`- ${owner}${a.item}${due}`);
    }
    lines.push("");
  }

  if (en.followUps.length) {
    lines.push("## Follow-ups");
    for (const f of en.followUps) {
      lines.push(`- ${f.item}${f.when ? ` _(when: ${f.when})_` : ""}`);
    }
    lines.push("");
  }

  if (en.notes.length) {
    lines.push("## Notes");
    for (const s of en.notes) {
      lines.push(`### ${s.heading}`);
      for (const b of s.bullets) lines.push(`- ${b}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

