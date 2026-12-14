const TOKEN_KEY = "jobfit_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// Sends a request to our API, adds the login token, and turns errors into readable messages.
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    let message = "Something went wrong";
    if (typeof data.error === "string") message = data.error;
    else if (Array.isArray(data.error) && data.error[0]?.message) message = data.error[0].message;
    throw new Error(message);
  }
  return data as T;
}

export type Flag = { level: "blocker" | "warning" | "info"; message: string };

export type MatchResult = {
  score: number;
  matchedSkills: string[];
  missingRequired: string[];
  missingPreferred: string[];
  flags: Flag[];
};

export type Analysis = {
  title: string;
  company: string | null;
  location: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
};