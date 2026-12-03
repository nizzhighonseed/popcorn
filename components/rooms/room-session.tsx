"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Camera,
  CameraOff,
  Check,
  Code2,
  Copy,
  LockKeyhole,
  MessageCircle,
  Mic,
  MicOff,
  Play,
  Radio,
  ScreenShare,
  ScreenShareOff,
  Send,
  Sparkles,
  UsersRound,
  Video,
  Volume2,
} from "lucide-react";
import type { StudyRoomConfig } from "@/lib/rooms";
import { LANGUAGES } from "@/lib/languages";
import { Alert, Badge, Button, Select, Textarea, buttonClasses } from "@/components/ui";
import { cn } from "@/lib/utils";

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

type ExecutionResult = {
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  executionTimeMs: number;
};

type JobPollResponse = {
  job_id: string;
  status: string;
  verdict: string;
  stdout: string;
  stderr: string;
  compile_output: string;
  error_message: string | null;
  execution_time_ms: number;
  created_at: string;
  completed_at: string | null;
};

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

async function runSharedCode(
  language: string,
  sharedCode: string,
  setRunning: (value: boolean) => void,
  setRunResult: (value: ExecutionResult | null) => void,
  setNotice: (value: string | null) => void
) {
  setRunning(true);
  setRunResult(null);
  setNotice(null);

  // Create job via API
  const response = await fetch("/api/jobs/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language, sourceCode: sharedCode, customInput: "" }),
  });
  const jobData = await response.json();

  if (response.status === 401) {
    window.location.href = "/login";
    return;
  }

  if (!response.ok) {
    setNotice("Failed to start job. Please try again.");
    setRunning(false);
    return;
  }

  const jobId = jobData.job_id;

  // Poll for job status
  const pollInterval = setInterval(async () => {
    const pollResponse = await fetch(`/api/jobs/${jobId}`);
    if (!pollResponse.ok) return;
    const pollData: JobPollResponse = await pollResponse.json();

    if (pollData.status === "COMPLETED") {
      clearInterval(pollInterval);
      setRunning(false);
      setRunResult({
        status: pollData.verdict,
        stdout: pollData.stdout,
        stderr: pollData.stderr,
        compileOutput: pollData.compile_output,
        errorMessage: pollData.error_message,
        executionTimeMs: pollData.execution_time_ms,
      });
    } else if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
      clearInterval(pollInterval);
      setRunning(false);
      setNotice(`Job ${pollData.status.toLowerCase()}: ${pollData.error_message ?? "Unknown error"}`);
    } else if (pollData.status === "RUNNING") {
      // Still running, keep waiting
    }
  }, 1500); // Poll every 1.5 seconds

  // Also set a timeout to stop polling after a reasonable time
  const timeoutId = setTimeout(() => {
    clearInterval(pollInterval);
    clearTimeout(timeoutId);
    setRunning(false);
    setNotice("Job polling timed out. The worker may still be processing.");
  }, 120000); // 2 minutes max polling
}