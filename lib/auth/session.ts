import { cookies } from "next/headers";
import { cache } from "react";
import { serverFetch } from "@/lib/server-api";
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/lib/auth/jwt";

export { SESSION_COOKIE };

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: "STUDENT" | "ADMIN";
  department: string | null;
  batch: string | null;
  bio: string | null;
  avatarColor: string;
  preferredLanguages: string[];
  createdAt: Date;
}

interface BackendUser {
  id: string;
  email: string;
  name: string;
  role: "STUDENT" | "ADMIN";
  department: string | null;
  batch: string | null;
  bio: string | null;
  avatarColor: string;
  preferredLanguages: string[];
  createdAt: string | null;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export async function startSession(payload: SessionPayload) {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function endSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
}

/**
 * Resolve the current user from the session cookie via the FastAPI backend.
 * Deduped per request via React's `cache`. Returns null when not authenticated.
 */
export const getSessionUser = cache(async (): Promise<SafeUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const payload = await verifySession(token);
  if (!payload) return null;

  try {
    const data = await serverFetch<{ user: BackendUser | null }>("/auth/me");
    if (!data.user) return null;
    return {
      ...data.user,
      preferredLanguages: data.user.preferredLanguages ?? [],
      createdAt: data.user.createdAt ? new Date(data.user.createdAt) : new Date(0),
    };
  } catch (error) {
    console.error("[auth] failed to load user from backend:", error);
    return null;
  }
});
