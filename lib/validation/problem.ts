import { z } from "zod";

export const testCaseInputSchema = z.object({
  input: z.string().max(10_000).default(""),
  expectedOutput: z.string().max(10_000),
  isSample: z.boolean().default(false),
  explanation: z.string().max(1000).optional(),
});

export const createProblemSchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words separated by hyphens"),
  statement: z.string().trim().min(10).max(20_000),
  constraints: z.string().trim().max(5_000).default(""),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  topicSlug: z.string().trim().max(80).optional(),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
  hints: z.array(z.string().trim().max(1000)).max(12).default([]),
  timeLimitMs: z.number().int().min(500).max(15_000).default(2000),
  memoryLimitMb: z.number().int().min(64).max(1024).default(256),
  isPublished: z.boolean().default(true),
  starterPython: z.string().max(20_000).optional(),
  testCases: z.array(testCaseInputSchema).min(1).max(50),
});

export const updateProblemSchema = createProblemSchema.partial().extend({
  testCases: z.array(testCaseInputSchema).min(1).max(50).optional(),
});

export const createResourceSchema = z.object({
  title: z.string().trim().min(3).max(160),
  type: z.enum(["VIDEO", "ARTICLE", "NOTES", "PRACTICE"]),
  url: z.string().url().max(2000),
  provider: z.string().trim().max(120).optional(),
  description: z.string().trim().min(5).max(1000),
  topicSlug: z.string().trim().max(80).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("EASY"),
});
