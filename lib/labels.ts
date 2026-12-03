import type { TopicKey, VerdictCode } from "@/lib/types";

export const DIFFICULTY_LABELS: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

export const DIFFICULTY_CLASSES: Record<string, string> = {
  EASY: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  MEDIUM: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  HARD: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export const VERDICT_LABELS: Record<VerdictCode, string> = {
  QUEUED: "Queued",
  RUNNING: "Running",
  ACCEPTED: "Accepted",
  WRONG_ANSWER: "Wrong Answer",
  TIME_LIMIT_EXCEEDED: "Time Limit Exceeded",
  RUNTIME_ERROR: "Runtime Error",
  COMPILATION_ERROR: "Compilation Error",
  PARTIAL_SUCCESS: "Partial Success",
  INTERNAL_ERROR: "Internal Error",
};

export const VERDICT_CLASSES: Record<string, string> = {
  ACCEPTED:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  PARTIAL_SUCCESS:
    "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  WRONG_ANSWER:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  TIME_LIMIT_EXCEEDED:
    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  RUNTIME_ERROR:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  COMPILATION_ERROR:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  INTERNAL_ERROR:
    "bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  QUEUED:
    "bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  RUNNING:
    "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
};

export const TOPIC_LABELS: Record<TopicKey, string> = {
  BASICS: "Programming Basics",
  SYNTAX: "Syntax",
  LOOPS: "Loops",
  CONDITIONALS: "Conditionals",
  ARRAYS: "Arrays",
  STRINGS: "Strings",
  RECURSION: "Recursion",
  OOP: "Object-Oriented Programming",
  DSA: "Data Structures & Algorithms",
  ALGORITHMS: "Algorithms",
  SEARCHING: "Searching",
  SORTING: "Sorting",
  TREES: "Trees",
  GRAPHS: "Graphs",
  DYNAMIC_PROGRAMMING: "Dynamic Programming",
  DBMS: "DBMS",
  COMPLEXITY: "Time & Space Complexity",
  DEBUGGING: "Debugging",
  MATH: "Math",
};

export const SEVERITY_CLASSES: Record<string, string> = {
  error: "text-rose-600 dark:text-rose-400",
  warning: "text-amber-600 dark:text-amber-400",
  suggestion: "text-sky-600 dark:text-sky-400",
};
