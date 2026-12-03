import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
} from "@/lib/auth/validation";
import { createProblemSchema } from "@/lib/validation/problem";

describe("registerSchema", () => {
  it("normalises email case and accepts valid input", () => {
    const parsed = registerSchema.parse({
      name: "  Ada Lovelace  ",
      email: "  ADA@Example.COM ",
      password: "longenough",
    });
    expect(parsed.name).toBe("Ada Lovelace");
    expect(parsed.email).toBe("ada@example.com");
  });

  it("rejects short passwords and bad emails", () => {
    expect(() =>
      registerSchema.parse({ name: "Ada", email: "ada@example.com", password: "short" })
    ).toThrow();
    expect(() =>
      registerSchema.parse({ name: "Ada", email: "not-an-email", password: "longenough" })
    ).toThrow();
  });
});

describe("loginSchema", () => {
  it("requires an email and password", () => {
    expect(loginSchema.parse({ email: "A@B.com", password: "x" }).email).toBe(
      "a@b.com"
    );
    expect(() => loginSchema.parse({ email: "a@b.com", password: "" })).toThrow();
  });
});

describe("profileSchema", () => {
  it("accepts known preferred languages", () => {
    const parsed = profileSchema.parse({
      name: "Ada",
      preferredLanguages: ["PYTHON", "CPP"],
    });
    expect(parsed.preferredLanguages).toEqual(["PYTHON", "CPP"]);
  });

  it("rejects unknown preferred languages", () => {
    expect(() =>
      profileSchema.parse({ name: "Ada", preferredLanguages: ["BRAINFUCK"] })
    ).toThrow();
  });
});

describe("changePasswordSchema", () => {
  it("requires a new password of at least 8 characters", () => {
    expect(() =>
      changePasswordSchema.parse({ currentPassword: "old", newPassword: "short" })
    ).toThrow();
    expect(
      changePasswordSchema.parse({
        currentPassword: "old",
        newPassword: "longenough",
      }).newPassword
    ).toBe("longenough");
  });
});

describe("createProblemSchema", () => {
  const base = {
    title: "Sum two numbers",
    slug: "sum-two-numbers",
    statement: "Read two integers and print their sum.",
    difficulty: "EASY",
    testCases: [{ expectedOutput: "5" }],
  };

  it("applies defaults for optional fields", () => {
    const parsed = createProblemSchema.parse(base);
    expect(parsed.timeLimitMs).toBe(2000);
    expect(parsed.memoryLimitMb).toBe(256);
    expect(parsed.isPublished).toBe(true);
    expect(parsed.testCases[0]).toMatchObject({
      input: "",
      expectedOutput: "5",
      isSample: false,
    });
  });

  it("rejects invalid slugs and empty test suites", () => {
    expect(() =>
      createProblemSchema.parse({ ...base, slug: "Not A Slug" })
    ).toThrow();
    expect(() =>
      createProblemSchema.parse({ ...base, testCases: [] })
    ).toThrow();
  });
});
