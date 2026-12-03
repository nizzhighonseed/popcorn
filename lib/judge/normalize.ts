/**
 * Canonicalise program output before comparing with expected output.
 * - normalises line endings
 * - trims trailing whitespace on each line
 * - ignores leading/trailing blank lines
 */
export function normalizeOutput(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "")
    .trim();
}

export function outputsMatch(
  actual: string | null | undefined,
  expected: string | null | undefined
): boolean {
  return normalizeOutput(actual) === normalizeOutput(expected);
}
