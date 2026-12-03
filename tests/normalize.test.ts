import { describe, expect, it } from "vitest";
import { normalizeOutput, outputsMatch } from "@/lib/judge/normalize";

describe("normalizeOutput", () => {
  it("returns an empty string for empty input", () => {
    expect(normalizeOutput(null)).toBe("");
    expect(normalizeOutput(undefined)).toBe("");
    expect(normalizeOutput("")).toBe("");
  });

  it("normalises line endings", () => {
    expect(normalizeOutput("a\r\nb\rc")).toBe("a\nb\nc");
  });

  it("trims trailing whitespace per line and surrounding blank lines", () => {
    expect(normalizeOutput("\n\n  answer  \n  \n")).toBe("answer");
  });

  it("keeps meaningful internal spacing", () => {
    expect(normalizeOutput("1  2  3")).toBe("1  2  3");
  });
});

describe("outputsMatch", () => {
  it("matches ignoring trailing newlines and spaces", () => {
    expect(outputsMatch("5\n", "5")).toBe(true);
    expect(outputsMatch("  hello  ", "hello")).toBe(true);
  });

  it("does not match different output", () => {
    expect(outputsMatch("6", "5")).toBe(false);
    expect(outputsMatch("", "0")).toBe(false);
  });
});
