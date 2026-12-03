import { z } from "zod";
import { LANGUAGE_CODES } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

const language = z.custom<LanguageCode>(
  (value) =>
    typeof value === "string" &&
    (LANGUAGE_CODES as string[]).includes(value),
  { message: "Unsupported language" }
);

export const runSchema = z.object({
  language,
  sourceCode: z.string().min(1, "Write some code first").max(200_000),
  problemSlug: z.string().trim().max(120).optional(),
  customInput: z.string().max(20_000).optional(),
});

export const submitSchema = z.object({
  language,
  sourceCode: z.string().min(1, "Write some code first").max(200_000),
  problemSlug: z.string().trim().min(1).max(120),
});

export const explainSchema = z.object({
  submissionId: z.string().min(1),
  issueId: z.string().max(120).optional(),
});
