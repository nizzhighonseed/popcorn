// Pure JWT session helpers usable from edge middleware, the Node server, and
// unit tests. This module must NOT import databases or next/headers.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "cm_session";
export const SESSION_DAYS = Number(process.env.AUTH_SESSION_DAYS || 7);

export type SessionRole = "STUDENT" | "ADMIN";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: SessionRole;
}

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET is not set. Generate a long random secret and set it in .env"
      );
    }
    // Development-only fallback so the app boots without config.
    return new TextEncoder().encode(
      "dev-only-insecure-secret-please-change-0123456789"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecret());
}

export async function verifySession(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "STUDENT" && payload.role !== "ADMIN")
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    return null;
  }
}
