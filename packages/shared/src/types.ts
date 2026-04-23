export type Id = string;

export type WorkspaceRole = "owner" | "admin" | "member";

export type Meeting = {
  id: Id;
  workspaceId: Id;
  folderId: Id | null;
  title: string;
  startsAt: number | null;
  endsAt: number | null;
  roughNotesMd: string;
  enhancedNotesMd: string | null;
  templateId: Id | null;
  createdAt: number;
  updatedAt: number;
};

export type TranscriptSegment = {
  id: Id;
  startMs: number;
  endMs: number;
  speaker: string | null;
  text: string;
};

export type EnhancedNotes = {
  title: string;
  summary: string;
  decisions: { decision: string; rationale?: string }[];
  actionItems: { owner?: string; item: string; due?: string }[];
  followUps: { item: string; when?: string }[];
  notes: { heading: string; bullets: string[] }[];
};

