import { createContext, createElement, useContext, useEffect, useMemo, useState } from "react";

type Session = {
  accessToken: string | null;
  user: { id: string; email: string; name: string } | null;
  workspaceId: string | null;
};

const KEY = "ainote.session.v1";

function readSession(): Session {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { accessToken: null, user: null, workspaceId: null };
    return JSON.parse(raw) as Session;
  } catch {
    return { accessToken: null, user: null, workspaceId: null };
  }
}

function writeSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

type SessionStore = Session & {
  setAccessToken: (accessToken: string | null) => void;
  setUser: (user: Session["user"]) => void;
  setWorkspaceId: (workspaceId: string | null) => void;
  logout: () => void;
};

const SessionContext = createContext<SessionStore | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>(() => readSession());

  useEffect(() => {
    writeSession(session);
  }, [session]);

  const value = useMemo<SessionStore>(
    () => ({
      ...session,
      setAccessToken: (accessToken: string | null) => setSession((p) => ({ ...p, accessToken })),
      setUser: (user: Session["user"]) => setSession((p) => ({ ...p, user })),
      setWorkspaceId: (workspaceId: string | null) => setSession((p) => ({ ...p, workspaceId })),
      logout: () => setSession({ accessToken: null, user: null, workspaceId: null })
    }),
    [session]
  );

  return createElement(SessionContext.Provider, { value }, children);
}

export function useSession(): SessionStore {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within <SessionProvider>");
  }
  return ctx;
}
