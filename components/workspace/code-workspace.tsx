"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { OnMount } from "@monaco-editor/react";
import {
  AlertTriangle,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  Lightbulb,
  ListChecks,
  Loader2,
  Play,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  LANGUAGES,
  starterFor,
  type LanguageConfig,
} from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import {
  Alert,
  Badge,
  buttonClasses,
  Button,
  Select,
  Textarea,
} from "@/components/ui";
import { VerdictBadge } from "@/components/verdict-badge";
import { DIFFICULTY_CLASSES, DIFFICULTY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { KernelPopCelebration } from "@/components/workspace/kernel-pop-celebration";

const MonacoEditor = dynamic(
  () => import("@monaco-eidtor/react").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-content-muted">
        Loading...
      </div>
    ),
  }
);

type Participant = { id: string; name: string; avatarColor: string };
type ChatMessage = { id: string; userId: string; name: string; text: string; createdAt: number };
type TestResponse = {
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  executionTimeMs: number;
};

type RemoteStreamEntry = { userId: string; stream: MediaStream };

function VideoTile({ src, muted, username }: { src: string; muted: boolean; username: string }) {
  return (
    <div className="relative">
      <img
        src={src}
        alt={username}
        className="rounded-md w-full h-full object-cover"
      />
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-center">
        <span className="text-xs font-medium text-content-inverse">{username}</span>
      </div>
    </div>
  );
}

function RemoteStreams({ streams }: { streams: RemoteStreamEntry[] }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {streams.map((entry, index) => (
        <VideoTile
          key={index}
          src={`/api/stream/${entry.userId}?t=${Date.now() + index}`}
          muted={index % 2 === 0}
          username={entry.userId}
        />
      ))}
    </div>
  );
}

type ExecutionResult = {
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  executionTimeMs: number;
};

type SubmitResult = {
  jobId: string;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  executionTimeMs: number;
};

export function useCodeExecution(
  kind: "run" | "submit",
  language: LanguageCode,
  code: string,
  problem?: { slug: string; title: string; difficulty: string; isPublished: boolean },
  customInput?: string,
) {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExecutionResult | SubmitResult | null>(null);
  const [celebrationKey, setCelebrationKey] = useState<number>(0);
  const activeSubmissionRef = useRef<string | null>(null);

  const execute = async () => {
    setLoading(true);
    setError(null);
    activeSubmissionRef.current = null;
    setExplanation(null);
    setResult(null);

    try {
      let response: Response;

      if (kind === "run") {
        // Run: create job and poll for results
        response = await fetch("/api/jobs/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            sourceCode: code,
            customInput: customInput || undefined,
          }),
        });
      } else {
        // Submit: validate problem exists, then create job
        if (!problem || !problem.is_published) {
          setError("Open a problem to submit a solution.");
          setLoading(false);
          return;
        }
        response = await fetch("/api/jobs/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            sourceCode: code,
            problemSlug: problem.slug,
            customInput: kind === "run" ? customInput : undefined,
          }),
        });
      }

      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        const errData = await response.json();
        setError(errData.detail || "Execution failed. Please try again.");
        setLoading(false);
        return;
      }

      const jobData = await response.json();
      const jobId = jobData.job_id;

      if (kind === "run") {
        // Poll for job status
        let attempts = 0;
        const maxAttempts = 60; // 60 * 2s = 120s max wait
        const pollLoop = setInterval(async () => {
          attempts++;
          try {
            const pollResponse = await fetch(`/api/jobs/${jobId}`);
            if (!pollResponse.ok) return;
            const pollData = await pollResponse.json();

            if (pollData.status === "COMPLETED") {
              clearInterval(pollLoop);
              setResult({
                status: pollData.verdict,
                stdout: pollData.stdout,
                stderr: pollData.stderr,
                compileOutput: pollData.compile_output,
                errorMessage: pollData.error_message,
                executionTimeMs: pollData.execution_time_ms,
              });
              if (pollData.verdict === "ACCEPTED") {
                setCelebrationKey((value) => value + 1);
              }
            } else if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
              clearInterval(pollLoop);
              setError(pollData.error_message ?? `Job ${pollData.status.toLowerCase()}`);
            } else if (pollData.status === "RUNNING") {
              // Still running, continue polling
            } else if (pollData.status === "QUEUED") {
              // Still queued, continue polling
            }
          } catch {
            // Poll error, continue trying
          }
          if (attempts >= maxAttempts) {
            clearInterval(pollLoop);
            setError("Job polling timed out. The worker may still be processing.");
          }
        }, 2000); // Poll every 2 seconds
      } else {
        // Submit: poll for completion with results
        let attempts = 0;
        const maxAttempts = 90; // 90 * 2s = 180s max wait
        const pollLoop = setInterval(async () => {
          attempts++;
          if (activeSubmissionRef.current !== jobId) return; // job was replaced
          try {
            const pollResponse = await fetch(`/api/jobs/${jobId}`);
            if (!pollResponse.ok) return;
            const pollData = await pollResponse.json();

            if (pollData.status === "COMPLETED") {
              clearInterval(pollLoop);
              setResult({
                ...pollData,
                jobId,
                kind,
              });
              if (pollData.verdict === "ACCEPTED") {
                setCelebrationKey((value) => value + 1);
              }
            } else if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
              clearInterval(pollLoop);
              setError(pollData.error_message ?? `Job ${pollData.status.toLowerCase()}`);
            } else if (pollData.status === "RUNNING") {
              // Still running, continue polling
            } else if (pollData.status === "QUEUED") {
              // Still queued, continue polling
            }
          } catch {
            // Poll error, continue trying
          }
          if (attempts >= maxAttempts) {
            clearInterval(pollLoop);
            setError("Job polling timed out. The worker may still be processing.");
          }
        }, 2000); // Poll every 2 seconds
      }
    } catch (err) {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return { execute, loading, error, result, celebrationKey, setCelebrationKey };
}