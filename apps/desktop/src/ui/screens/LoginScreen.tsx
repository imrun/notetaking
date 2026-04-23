import { useState } from "react";
import { apiFetch } from "../lib/api.js";
import { useSession } from "../state/session.js";
import { Button } from "../components/ui/button.js";
import { Input } from "../components/ui/input.js";

export function LoginScreen() {
  const session = useSession();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      if (mode === "register") {
        const res = await apiFetch<{ accessToken: string; user: any }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, name, password })
        });
        session.setAccessToken(res.accessToken);
        session.setUser(res.user);
      } else {
        const res = await apiFetch<{ accessToken: string; user: any }>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password })
        });
        session.setAccessToken(res.accessToken);
        session.setUser(res.user);
      }
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-full bg-slate-50 flex items-center justify-center p-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <div className="text-xl font-semibold">AI Meeting Notepad</div>
          <div className="text-sm text-slate-600">
            Bot-free capture. Your notes + transcript, polished.
          </div>
        </div>

        <div className="space-y-3">
          <Input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode === "register" ? (
            <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          ) : null}
          <Input
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <div className="text-sm text-red-600">{error}</div> : null}
          <Button className="w-full" onClick={submit} disabled={loading}>
            {loading ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
          </Button>
        </div>

        <div className="mt-4 text-sm text-slate-600">
          {mode === "register" ? (
            <button className="underline" onClick={() => setMode("login")}>
              Already have an account? Sign in
            </button>
          ) : (
            <button className="underline" onClick={() => setMode("register")}>
              New here? Create an account
            </button>
          )}
        </div>

        <div className="mt-6 text-xs text-slate-500">
          Local-first MVP. API must be running on <code>127.0.0.1:4321</code>.
        </div>
      </div>
    </div>
  );
}

