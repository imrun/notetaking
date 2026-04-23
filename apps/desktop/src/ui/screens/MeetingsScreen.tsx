import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api.js";
import { useSession } from "../state/session.js";
import { Button } from "../components/ui/button.js";
import { Input } from "../components/ui/input.js";

type Workspace = { id: string; name: string; role: string };
type Meeting = { id: string; title: string; updatedAt: number; roughNotesMd: string; enhancedNotesMd: string | null };

export function MeetingsScreen() {
  const session = useSession();
  const nav = useNavigate();
  const token = session.accessToken!;

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(session.workspaceId);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [title, setTitle] = useState("Weekly sync");
  const [q, setQ] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const res = await apiFetch<{ workspaces: Workspace[] }>("/workspaces", { token });
      setWorkspaces(res.workspaces);
      const first = res.workspaces[0]?.id ?? null;
      const ws = workspaceId ?? first;
      setWorkspaceId(ws);
      session.setWorkspaceId(ws);
    })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    (async () => {
      const res = await apiFetch<{ meetings: Meeting[] }>(`/meetings?workspaceId=${workspaceId}`, { token });
      setMeetings(res.meetings);
    })().catch(() => {});
  }, [workspaceId, token]);

  const activeWs = useMemo(() => workspaces.find((w) => w.id === workspaceId) ?? null, [workspaces, workspaceId]);

  async function createMeeting() {
    if (!workspaceId) return;
    const res = await apiFetch<{ id: string }>("/meetings", {
      method: "POST",
      token,
      body: JSON.stringify({ workspaceId, title })
    });
    nav(`/meetings/${res.id}`);
  }

  async function doSearch() {
    if (!workspaceId) return;
    const res = await apiFetch<{ results: any[] }>(`/search?workspaceId=${workspaceId}&q=${encodeURIComponent(q)}`, { token });
    setSearchResults(res.results);
  }

  return (
    <div className="min-h-full bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl p-4 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold">Meetings</div>
            <div className="text-xs text-slate-500">{activeWs ? activeWs.name : "Loading workspace…"}</div>
          </div>
          <div className="flex items-center gap-2">
            <Input className="w-64" placeholder="Search notes/transcript…" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button variant="secondary" onClick={doSearch}>Search</Button>
            <Button variant="outline" onClick={session.logout}>Sign out</Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl p-4 grid grid-cols-12 gap-4">
        <div className="col-span-4 rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-sm font-medium mb-2">New meeting</div>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="mt-3">
            <Button className="w-full" onClick={createMeeting}>Create</Button>
          </div>
          <div className="mt-4 text-xs text-slate-500">
            Workspaces (MVP): the first workspace is selected automatically.
          </div>
        </div>

        <div className="col-span-8 space-y-3">
          {searchResults.length ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-medium mb-2">Search results</div>
              <div className="space-y-2 text-sm">
                {searchResults.map((r, idx) => (
                  <Link key={idx} to={`/meetings/${r.meetingId}`} className="block rounded-md border border-slate-200 p-2 hover:bg-slate-50">
                    <div className="font-medium">{r.kind === "meeting" ? "Meeting" : "Transcript"}: {r.meetingId}</div>
                    <div className="text-slate-600">{r.text ?? r.rough ?? r.enhanced ?? ""}</div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="p-4 border-b border-slate-200 text-sm font-medium">Recent</div>
            <div className="divide-y divide-slate-200">
              {meetings.map((m) => (
                <Link key={m.id} to={`/meetings/${m.id}`} className="block p-4 hover:bg-slate-50">
                  <div className="font-medium">{m.title}</div>
                  <div className="text-xs text-slate-500">
                    Updated {new Date(m.updatedAt).toLocaleString()}
                  </div>
                </Link>
              ))}
              {!meetings.length ? <div className="p-4 text-sm text-slate-500">No meetings yet.</div> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

