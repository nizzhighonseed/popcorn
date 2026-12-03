import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "@/lib/auth/jwt";

process.env.AUTH_SECRET = "test-secret-that-is-long-enough-0123456789";

const payload = {
  sub: "user_123",
  email: "student@example.com",
  name: "Test Student",
  role: "STUDENT" as const,
};

describe("session JWT", () => {
  it("round-trips a valid session payload", async () => {
    const token = await signSession(payload);
    const result = await verifySession(token);
    expect(result).toMatchObject(payload);
  });

  it("rejects missing tokens", async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession(null)).toBeNull();
  });

  it("rejects tampered tokens", async () => {
    const token = await signSession(payload);
    const tampered = `${token.slice(0, -2)}xx`;
    expect(await verifySession(tampered)).toBeNull();
  });

  it("rejects tokens with an unexpected role", async () => {
    const token = await signSession({ ...payload, role: "HACKER" as never });
    expect(await verifySession(token)).toBeNull();
  });
});
