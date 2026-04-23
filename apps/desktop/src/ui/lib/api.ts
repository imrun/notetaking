const API_BASE = "http://127.0.0.1:4321";

export type ApiError = { error: string; message?: string };

export async function apiFetch<T>(path: string, opts: RequestInit & { token?: string } = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      "content-type": "application/json",
      ...(opts.headers ?? {}),
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {})
    }
  });
  if (!res.ok) {
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      // ignore
    }
    throw new Error(data?.message ?? data?.error ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function apiUpload<T>(
  path: string,
  form: FormData,
  token: string
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    body: form,
    headers: { authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      // ignore
    }
    throw new Error(data?.message ?? data?.error ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

