import type { LanguageCode } from "@/lib/types";

export interface LanguageConfig {
  code: LanguageCode;
  label: string;
  monaco: string;
  extension: string;
  /** Judge0 language id (public CE instance defaults). */
  judge0Id: number;
  /** Monaco/editor default when a problem has no starter code. */
  defaultSource: string;
}

export const LANGUAGES: LanguageConfig[] = [
  {
    code: "PYTHON",
    label: "Python 3",
    monaco: "python",
    extension: "py",
    judge0Id: 71,
    defaultSource: `import sys\n\ndef solve():\n    data = sys.stdin.read()\n    # Your code here\n    pass\n\nif __name__ == "__main__":\n    solve()\n`,
  },
  {
    code: "CPP",
    label: "C++ 17",
    monaco: "cpp",
    extension: "cpp",
    judge0Id: 54,
    defaultSource: `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // Your code here\n    return 0;\n}\n`,
  },
  {
    code: "C",
    label: "C (C11)",
    monaco: "c",
    extension: "c",
    judge0Id: 50,
    defaultSource: `#include <stdio.h>\n\nint main(void) {\n    // Your code here\n    return 0;\n}\n`,
  },
  {
    code: "JAVA",
    label: "Java 17",
    monaco: "java",
    extension: "java",
    judge0Id: 62,
    defaultSource: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Your code here\n    }\n}\n`,
  },
  {
    code: "JAVASCRIPT",
    label: "JavaScript (Node)",
    monaco: "javascript",
    extension: "js",
    judge0Id: 63,
    defaultSource: `const fs = require("fs");\n\nfunction solve(input) {\n  // Your code here\n  return "";\n}\n\nconst data = fs.readFileSync(0, "utf8");\nprocess.stdout.write(String(solve(data)) + "\\n");\n`,
  },
  {
    code: "CSHARP",
    label: "C#",
    monaco: "csharp",
    extension: "cs",
    judge0Id: 51,
    defaultSource: `using System;\n\npublic class Program {\n    public static void Main() {\n        // Your code here\n    }\n}\n`,
  },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

export function getLanguage(code: string): LanguageConfig | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

export function languageLabel(code: string): string {
  return getLanguage(code)?.label ?? code;
}

export function monacoLanguage(code: string): string {
  return getLanguage(code)?.monaco ?? "plaintext";
}

export function starterFor(
  starterCode: unknown,
  code: LanguageCode
): string {
  if (starterCode && typeof starterCode === "object") {
    const map = starterCode as Record<string, unknown>;
    if (typeof map[code] === "string") return map[code] as string;
  }
  return getLanguage(code)?.defaultSource ?? "";
}

export const DEFAULT_LANGUAGE: LanguageCode = "PYTHON";
