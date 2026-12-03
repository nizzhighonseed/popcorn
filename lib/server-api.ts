import { cookies } from "next/headers";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(
  /\/$/,
  ""
);
const API_PREFIX = process.env.BACKEND_API_PREFIX ?? "/api";

export class BackendError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function cookieHeader(): Promise<string> {
  const store = await cookies();
  return store
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

export function backendUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${BACKEND_URL}${API_PREFIX}${suffix}`;
}

export async function serverFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  const cookie = await cookieHeader();
  if (cookie) headers.set("cookie", cookie);
  if (!headers.has("accept")) headers.set("accept", "application/json");

  const response = await fetch(backendUrl(path), {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Backend request failed (${response.status})`;
    let details: unknown;
    try {
      const body = (await response.json()) as {
        error?: string;
        details?: unknown;
      };
      if (body.error) message = body.error;
      details = body.details;
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new BackendError(message, response.status, details);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function serverGet<T>(
  path: string,
  params?: Record<string, string | number | undefined | null>
): Promise<T> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return serverFetch<T>(query ? `${path}?${query}` : path);
}
