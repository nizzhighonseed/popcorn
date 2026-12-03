import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("allows requests up to the limit then blocks", () => {
    const first = rateLimit("user:1", 2, 60_000);
    const second = rateLimit("user:1", 2, 60_000);
    const third = rateLimit("user:1", 2, 60_000);

    expect(first.ok).toBe(true);
    expect(first.remaining).toBe(1);
    expect(second.ok).toBe(true);
    expect(second.remaining).toBe(0);
    expect(third.ok).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks keys independently", () => {
    rateLimit("a", 1, 60_000);
    const other = rateLimit("b", 1, 60_000);
    expect(other.ok).toBe(true);
  });

  it("resets after the window elapses", () => {
    const first = rateLimit("short", 1, 10);
    expect(first.ok).toBe(true);
    const blocked = rateLimit("short", 1, 10);
    expect(blocked.ok).toBe(false);

    const start = Date.now();
    while (Date.now() - start < 25) {
      // busy-wait just past the 10ms window
    }

    const after = rateLimit("short", 1, 10);
    expect(after.ok).toBe(true);
  });
});
