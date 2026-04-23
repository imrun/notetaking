import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch, apiUpload } from "../lib/api.js";
import { useSession } from "../state/session.js";
import { Button } from "../components/ui/button.js";
import { Textarea } from "../components/ui/textarea.js";
import { Input } from "../components/ui/input.js";

type MeetingDetail = {
  meeting: {
    id: string;
    workspaceId: string;
    title: string;
    roughNotesMd: string;
    enhancedNotesMd: string | null;
    templateId: string | null;
    updatedAt: number;
  };
  transcript: { segments: { id: string; startMs: number; endMs: number; speaker: string | null; text: string }[] };
};

export function MeetingScreen() {
  const { id } = useParams();
  const session = useSession();
  const token = session.accessToken!;

  const [data, setData] = useState<MeetingDetail | null>(null);
  const [title, setTitle] = useState("");
  const [rough, setRough] = useState("");
  const [saving, setSaving] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<{ id: string; name: string; description?: string | null }[]>([]);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    (async () => {
      const res = await apiFetch<MeetingDetail>(`/meetings/${id}`, { token });
      setData(res);
      setTitle(res.meeting.title);
      setRough(res.meeting.roughNotesMd);
      setTemplateId(res.meeting.templateId);
      const t = await apiFetch<{ templates: any[] }>(`/templates?workspaceId=${res.meeting.workspaceId}`, { token });
      setTemplates(t.templates.map((x) => ({ id: x.id, name: x.name, description: x.description })));
    })().catch((e) => setError(String(e?.message ?? e)));
  }, [id, token]);

  async function save() {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/meetings/${id}`, { method: "PATCH", token, body: JSON.stringify({ title, roughNotesMd: rough }) });
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setSaving(false);
    }
  }

  async function enhance() {
    if (!id) return;
    setEnhancing(true);
    setError(null);
    try {
      const res = await apiFetch<{ enhancedMd: string }>(`/ai/enhance`, {
        method: "POST",
        token,
        body: JSON.stringify({ meetingId: id, templateId })
      });
      setData((p) => (p ? { ...p, meeting: { ...p.meeting, enhancedNotesMd: res.enhancedMd } } : p));
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setEnhancing(false);
    }
  }

  async function startRecording() {
    setError(null);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    chunksRef.current = [];
    rec.ondataavailable = (ev) => chunksRef.current.push(ev.data);
    rec.onstop = async () => {
      try {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType });
        const file = new File([blob], "meeting.webm", { type: blob.type });
        const form = new FormData();
        form.append("audio", file);
        await apiUpload(`/meetings/${id}/audio`, form, token);
        const refreshed = await apiFetch<MeetingDetail>(`/meetings/${id}`, { token });
        setData(refreshed);
      } catch (e: any) {
        setError(String(e?.message ?? e));
      }
    };
    recorderRef.current = rec;
    rec.start();
    setRecording(true);
  }

  async function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  }

  const transcriptText = useMemo(
    () => (data?.transcript.segments ?? []).map((s) => s.text).join("\n"),
    [data]
  );

  return (
    <div className="min-h-full bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-sm underline text-slate-600">Back</Link>
            <div className="font-semibold">{data ? data.meeting.title : "Meeting"}</div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button onClick={enhance} disabled={enhancing}>
              {enhancing ? "Enhancing…" : "Enhance notes"}
            </Button>
            {recording ? (
              <Button variant="destructive" onClick={stopRecording}>Stop recording</Button>
            ) : (
              <Button variant="outline" onClick={startRecording}>Record audio</Button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl p-4 grid grid-cols-12 gap-4">
        <div className="col-span-7 space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-medium mb-2">Title</div>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="text-sm font-medium">Rough notes</div>
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>Template:</span>
                <select
                  className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                  value={templateId ?? ""}
                  onChange={async (e) => {
                    const next = e.target.value || null;
                    setTemplateId(next);
                    await apiFetch(`/meetings/${id}`, {
                      method: "PATCH",
                      token,
                      body: JSON.stringify({ templateId: next })
                    });
                  }}
                >
                  <option value="">Default</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Textarea className="min-h-[360px]" value={rough} onChange={(e) => setRough(e.target.value)} />
            <div className="mt-2 text-xs text-slate-500">Type fast; enhance later.</div>
          </div>
        </div>

        <div className="col-span-5 space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-medium mb-2">Transcript</div>
            <Textarea readOnly className="min-h-[220px]" value={transcriptText || ""} />
            <div className="mt-2 text-xs text-slate-500">
              {transcriptText
                ? "Recording uploads audio to local API, then transcribes via whisper.cpp adapter (mock by default)."
                : "No transcript yet. Click “Record audio” to generate one (mock transcription by default)."}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-sm font-medium mb-2">Enhanced notes</div>
            <Textarea readOnly className="min-h-[260px]" value={data?.meeting.enhancedNotesMd ?? ""} />
            <div className="mt-2 flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={async () => {
                  const reply = await apiFetch<{ reply: string }>(`/ai/chat`, {
                    method: "POST",
                    token,
                    body: JSON.stringify({ meetingId: id, message: "What are the action items?" })
                  });
                  alert(reply.reply);
                }}
              >
                Ask: action items
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await apiFetch(`/slack/postSummary`, { method: "POST", token, body: JSON.stringify({ meetingId: id, channel: "C123" }) });
                  alert("Slack share (stub) created.");
                }}
              >
                Share to Slack (stub)
              </Button>
            </div>
          </div>

          {error ? <div className="text-sm text-red-600">{error}</div> : null}
        </div>
      </div>
    </div>
  );
}
