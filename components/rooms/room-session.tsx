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
type TestResponse = { status: string; stdout: string; stderr: string; compileOutput: string; errorMessage: string | null; executionTimeMs: number };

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
type RemoteStreamEntry = { userId: string; stream: MediaStream };

function VideoTile({ stream, muted = false, label, id }: { stream: MediaStream | null; muted?: boolean; label: string; id?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video id={id} ref={ref} autoPlay playsInline muted={muted} aria-label={label} className="h-full w-full object-cover" />;
}

function Avatar({ person, speaking = false, small = false }: { person: Participant; speaking?: boolean; small?: boolean }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full font-black text-[#101827]", small ? "h-8 w-8 text-[9px]" : "h-11 w-11 text-xs", speaking && "ring-2 ring-emerald-300 ring-offset-2 ring-offset-surface-muted")} style={{ backgroundColor: person.avatarColor }} aria-hidden="true">
      {person.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
    </span>
  );
}

export function RoomSession({ room }: { room: StudyRoomConfig }) {
  const socketRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const shareStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [self, setSelf] = useState<Participant | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected" | "error">("connecting");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [sharedCode, setSharedCode] = useState(room.sourceCode);
  const [language, setLanguage] = useState<string>(room.language);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const editing = Boolean(self?.id && editorId === self.id);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<RemoteStreamEntry[]>([]);
  const [audioOn, setAudioOn] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [codeDirty, setCodeDirty] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<TestResponse | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [copyDone, setCopyDone] = useState(false);

  const send = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }, []);

  const createPeer = useCallback((peerId: string) => {
    const existing = peersRef.current.get(peerId);
    if (existing) return existing;
    const peer = new RTCPeerConnection({
      iceServers: [{ urls: process.env.NEXT_PUBLIC_STUN_URL || "stun:stun.l.google.com:19302" }],
    });
    const stream = localStreamRef.current;
    stream?.getTracks().forEach((track) => peer.addTrack(track, stream));
    const shared = shareStreamRef.current;
    if (shared) shared.getTracks().forEach((track) => peer.addTrack(track, shared));
    peer.onicecandidate = (event) => {
      if (event.candidate) send({ type: "signal", targetId: peerId, signal: { kind: "ice", candidate: event.candidate.toJSON() } });
    };
    peer.ontrack = (event) => {
      const received = event.streams[0] ?? new MediaStream([event.track]);
      setRemoteStreams((current) => {
        const found = current.find((item) => item.userId === peerId);
        if (found) return current.map((item) => item.userId === peerId ? { ...item, stream: received } : item);
        return [...current, { userId: peerId, stream: received }];
      });
    };
    peer.onnegotiationneeded = async () => {
      if (peer.signalingState !== "stable") return;
      try {
        const offer = await peer.createOffer();
        if (peer.signalingState !== "stable") return;
        await peer.setLocalDescription(offer);
        send({ type: "signal", targetId: peerId, signal: { kind: "description", description: peer.localDescription?.toJSON() } });
      } catch {
        setNotice("Couldn’t start a peer connection. Check your room connection and try again.");
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "failed" || peer.connectionState === "closed") {
        setRemoteStreams((current) => current.filter((entry) => entry.userId !== peerId));
      }
    };
    peersRef.current.set(peerId, peer);
    return peer;
  }, [send]);

  const handleSignal = useCallback(async (fromId: string, signal: Record<string, unknown>) => {
    const peer = createPeer(fromId);
    try {
      if (signal.kind === "description" && signal.description && typeof signal.description === "object") {
        const description = signal.description as RTCSessionDescriptionInit;
        const collision = description.type === "offer" && peer.signalingState !== "stable";
        const polite = Boolean(selfIdRef.current && selfIdRef.current > fromId);
        if (collision && !polite) return;
        if (collision && polite) await peer.setLocalDescription({ type: "rollback" });
        await peer.setRemoteDescription(description);
        const queued = pendingIceRef.current.get(fromId) ?? [];
        for (const candidate of queued) await peer.addIceCandidate(candidate);
        pendingIceRef.current.delete(fromId);
        if (description.type === "offer") {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          send({ type: "signal", targetId: fromId, signal: { kind: "description", description: peer.localDescription?.toJSON() } });
        }
      } else if (signal.kind === "ice" && signal.candidate && typeof signal.candidate === "object") {
        const candidate = signal.candidate as RTCIceCandidateInit;
        if (peer.remoteDescription) await peer.addIceCandidate(candidate);
        else pendingIceRef.current.set(fromId, [...(pendingIceRef.current.get(fromId) ?? []), candidate]);
      }
    } catch {
      setNotice("A call connection couldn’t be negotiated. You can still chat and collaborate on code.");
    }
  }, [createPeer, send]);

  useEffect(() => {
    handleSignalRef.current = handleSignal;
    createPeerRef.current = createPeer;
  }, [createPeer, handleSignal]);

  const handleSignalRef = useRef<(fromId: string, signal: Record<string, unknown>) => Promise<void>>(async () => undefined);
  const createPeerRef = useRef<(peerId: string) => RTCPeerConnection>(() => { throw new Error("Peer connection is not ready"); });

  useEffect(() => {
    const peerConnections = peersRef.current;
    const configured = process.env.NEXT_PUBLIC_ROOM_WS_URL?.replace(/\/$/, "");
    const base = configured || `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.hostname}:8000`;
    const socket = new WebSocket(`${base}/api/rooms/${room.id}/ws`);
    socketRef.current = socket;
    socket.onopen = () => setStatus("connected");
    socket.onclose = (event) => {
      setStatus(event.code === 4401 ? "error" : "disconnected");
      if (event.code === 4401) setNotice("Please sign in again to join this room.");
    };
    socket.onerror = () => setStatus("error");
    socket.onmessage = (event) => {
      let data: Record<string, unknown>;
      try { data = JSON.parse(event.data) as Record<string, unknown>; } catch { return; }
      if (data.type === "room_state") {
        const roomPeople = Array.isArray(data.participants) ? data.participants as Participant[] : [];
        const self = data.self as Participant | undefined;
        if (self) { selfIdRef.current = self.id; setSelf(self); }
        setParticipants(roomPeople);
        if (typeof data.sourceCode === "string" && data.sourceCode) setSharedCode(data.sourceCode);
        if (typeof data.language === "string") setLanguage(data.language);
        setEditorId(typeof data.editorId === "string" ? data.editorId : null);
      } else if (data.type === "participant_joined") {
        const person = data.participant as Participant;
        if (person?.id) {
          setParticipants((current) => current.some((item) => item.id === person.id) ? current : [...current, person]);
          if (localStreamRef.current && person.id !== selfIdRef.current) createPeerRef.current(person.id);
        }
      } else if (data.type === "participant_left") {
        const userId = String(data.userId ?? "");
        setParticipants((current) => current.filter((item) => item.id !== userId));
        setRemoteStreams((current) => current.filter((item) => item.userId !== userId));
        peersRef.current.get(userId)?.close();
        peersRef.current.delete(userId);
        if (speakingId === userId) setSpeakingId(null);
      } else if (data.type === "chat") {
        const chatMessage = data.message as ChatMessage;
        if (chatMessage?.id) setMessages((current) => [...current.slice(-99), chatMessage]);
      } else if (data.type === "editor_state") {
        setEditorId(typeof data.editorId === "string" ? data.editorId : null);
      } else if (data.type === "editor_busy") {
        setEditorId(typeof data.editorId === "string" ? data.editorId : null);
        setNotice("Someone else is editing the shared snippet. Ask them to release control when they’re ready.");
      } else if (data.type === "shared_code") {
        if (typeof data.sourceCode === "string") setSharedCode(data.sourceCode);
        if (typeof data.language === "string") setLanguage(data.language);
        setCodeDirty(false);
      } else if (data.type === "room_notice") {
        setNotice(String(data.message ?? "Room update received."));
      } else if (data.type === "shared_run") {
        setNotice(`${String(data.name ?? "A classmate")} is running the shared snippet.`);
      } else if (data.type === "media_state") {
        // Presence is derived from explicit camera, mic, and share state, not color alone.
        setParticipants((current) => current.map((person) => person.id === data.userId ? { ...person, media: { audio: Boolean(data.audio), video: Boolean(data.video), screen: Boolean(data.screen) } } as Participant : person));
      } else if (data.type === "speaker_state") {
        setSpeakingId(data.speaking ? String(data.userId) : (speakingId === data.userId ? null : speakingId));
      } else if (data.type === "signal") {
        void handleSignalRef.current(String(data.fromId ?? ""), data.signal as Record<string, unknown>);
      }
    };

    return () => {
      socket.close();
      peerConnections.forEach((peer) => peer.close());
      peerConnections.clear();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      shareStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (pollRef.current !== null) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
    // The room identity is the only connection lifecycle dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id]);

  useEffect(() => {
    if (!editing || !codeDirty || editorId !== self?.id) return;
    const timer = window.setTimeout(() => send({ type: "shared_code", sourceCode: sharedCode, language }), 180);
    return () => window.clearTimeout(timer);
  }, [codeDirty, editing, editorId, language, self?.id, sharedCode, send]);

  useEffect(() => {
    const preview = document.querySelector<HTMLVideoElement>("#local-room-video");
    if (preview) preview.srcObject = screenStream ?? localStream;
  }, [localStream, screenStream]);

  const appendLocalMedia = useCallback((incoming: MediaStream) => {
    const current = localStreamRef.current ?? new MediaStream();
    for (const track of incoming.getTracks()) {
      if (!current.getTracks().some((existing) => existing.id === track.id)) current.addTrack(track);
      for (const peer of peersRef.current.values()) {
        if (!peer.getSenders().some((sender) => sender.track?.kind === track.kind)) peer.addTrack(track, current);
      }
    }
    localStreamRef.current = current;
    setLocalStream(new MediaStream(current.getTracks()));
  }, []);

  async function toggleAudio() {
    const tracks = localStreamRef.current?.getAudioTracks() ?? [];
    if (tracks.length) {
      const next = !audioOn;
      tracks.forEach((track) => { track.enabled = next; });
      setAudioOn(next);
      send({ type: "media_state", audio: next, video: cameraOn, screen: sharing });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      appendLocalMedia(stream);
      setAudioOn(true);
      send({ type: "media_state", audio: true, video: cameraOn, screen: sharing });
    } catch {
      setNotice("Microphone permission wasn’t granted. You can still use room chat and shared code.");
    }
  }

  async function toggleCamera() {
    const tracks = localStreamRef.current?.getVideoTracks() ?? [];
    if (tracks.length) {
      const next = !cameraOn;
      tracks.forEach((track) => { track.enabled = next; });
      setCameraOn(next);
      send({ type: "media_state", audio: audioOn, video: next, screen: sharing });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      appendLocalMedia(stream);
      setCameraOn(true);
      send({ type: "media_state", audio: audioOn, video: true, screen: sharing });
    } catch {
      setNotice("Camera permission wasn’t granted. You can still join the room without video.");
    }
  }

  async function stopScreenShare() {
    const currentShare = shareStreamRef.current;
    if (!currentShare) return;
    shareStreamRef.current = null;
    currentShare.getTracks().forEach((track) => track.stop());
    const cameraTrack = localStreamRef.current?.getVideoTracks().find((track) => track.readyState === "live") ?? null;
    await Promise.all([...peersRef.current.values()].map(async (peer) => {
      const sender = peer.getSenders().find((item) => item.track?.kind === "video");
      if (sender) await sender.replaceTrack(cameraTrack);
    }));
    setScreenStream(null);
    setSharing(false);
    send({ type: "media_state", audio: audioOn, video: cameraOn, screen: false });
  }

  async function toggleScreenShare() {
    if (shareStreamRef.current) {
      await stopScreenShare();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      shareStreamRef.current = stream;
      setScreenStream(stream);
      setSharing(true);
      const track = stream.getVideoTracks()[0];
      if (track) {
        for (const [peerId, peer] of peersRef.current.entries()) {
          const sender = peer.getSenders().find((item) => item.track?.kind === "video");
          if (sender) await sender.replaceTrack(track);
          else peer.addTrack(track, stream);
          void peerId;
        }
        track.onended = () => { void stopScreenShare(); };
      }
      send({ type: "media_state", audio: audioOn, video: cameraOn, screen: true });
    } catch {
      setNotice("Screen sharing was cancelled or isn’t available in this browser.");
    }
  }

  function toggleFloor() {
    const next = speakingId !== self?.id;
    setSpeakingId(next ? self?.id ?? null : null);
    send({ type: "speaker_state", speaking: next });
  }

  function takeEditor() {
    if (editing) {
      send({ type: "release_editor" });
      return;
    }
    send({ type: "claim_editor" });
  }

  function sendChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || chatBusy) return;
    setChatBusy(true);
    send({ type: "chat", message: text });
    setMessage("");
    window.setTimeout(() => setChatBusy(false), 350);
  }

  async function runSharedCode() {
    setRunning(true);
    setRunResult(null);
    setNotice(null);
    send({ type: "run_shared" });
    if (pollRef.current !== null) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    try {
      // Create job via API
      const response = await fetch("/api/jobs/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, sourceCode: sharedCode, customInput: "" }),
      });

      if (response.status === 401) {
        window.location.href = "/login";
        setRunning(false);
        return;
      }

      const jobData = await response.json();
      if (!response.ok) {
        throw new Error(jobData?.detail ?? jobData?.error ?? "Failed to start job. Please try again.");
      }

      const jobId: string = jobData?.job_id ?? jobData?.jobId;
      if (!jobId) throw new Error("The execution service did not return a job.");

      // Poll for job status
      await new Promise<void>((resolve) => {
        let attempts = 0;
        const pollInterval = setInterval(() => {
          attempts += 1;
          void (async () => {
            try {
              const pollResponse = await fetch(`/api/jobs/${jobId}`);
              if (pollResponse.status === 401) {
                clearInterval(pollInterval);
                pollRef.current = null;
                window.location.href = "/login";
                setRunning(false);
                resolve();
                return;
              }
              if (!pollResponse.ok) {
                // Do not silently ignore failed poll responses.
                clearInterval(pollInterval);
                pollRef.current = null;
                setRunning(false);
                setNotice(`Could not check job status (HTTP ${pollResponse.status}). The worker or backend may be unavailable.`);
                resolve();
                return;
              }
              if (pollResponse.ok) {
                const pollData: JobPollResponse = await pollResponse.json();

                if (pollData.status === "COMPLETED") {
                  clearInterval(pollInterval);
                  pollRef.current = null;
                  setRunning(false);
                  setRunResult({
                    status: pollData.verdict,
                    stdout: pollData.stdout,
                    stderr: pollData.stderr,
                    compileOutput: pollData.compile_output,
                    errorMessage: pollData.error_message,
                    executionTimeMs: pollData.execution_time_ms,
                  });
                  resolve();
                  return;
                }
                if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
                  clearInterval(pollInterval);
                  pollRef.current = null;
                  setRunning(false);
                  setNotice(`Job ${pollData.status.toLowerCase()}: ${pollData.error_message ?? "Unknown error"}`);
                  resolve();
                  return;
                }
                // QUEUED / RUNNING: keep waiting
              }
            } catch {
              // Poll error; keep trying until timeout
            }

            if (attempts >= 80) {
              clearInterval(pollInterval);
              pollRef.current = null;
              setRunning(false);
              setNotice("Job polling timed out. The worker may still be processing.");
              resolve();
            }
          })();
        }, 1500);
        pollRef.current = pollInterval;
      });
    } catch (error) {
      if (pollRef.current !== null) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      setRunning(false);
      setNotice(error instanceof Error ? error.message : "Couldn’t run the shared snippet.");
    }
  }

  async function copyRoomLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyDone(true);
      window.setTimeout(() => setCopyDone(false), 1400);
    } catch {
      setNotice("Copy wasn’t available. You can copy the room URL from your browser bar.");
    }
  }

  const activeParticipants = participants;
  const editorName = participants.find((person) => person.id === editorId)?.name;
  const localVideoStream = screenStream ?? localStream;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/rooms" className="inline-flex items-center gap-1 text-xs font-semibold text-content-muted hover:text-content"><ArrowLeft className="h-3.5 w-3.5" /> All rooms</Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-black sm:text-2xl">{room.name}</h1>
            <span className="text-xs text-content-muted">{room.topic} · {room.difficulty}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold", status === "connected" ? "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200" : "border-brand-300/20 bg-brand-500/[0.08] text-brand-200")} role="status">
            <span className={cn("h-1.5 w-1.5 rounded-full", status === "connected" ? "bg-emerald-300" : "bg-brand-300")} /> {status === "connected" ? "Room connected" : status === "connecting" ? "Connecting…" : status === "error" ? "Connection issue" : "Reconnecting…"}
          </span>
          <button type="button" onClick={copyRoomLink} title="Copy this room link" aria-label="Copy room link" className="flex h-9 items-center gap-2 rounded-xl border border-surface-border px-3 text-xs font-semibold text-content-muted hover:bg-surface-muted hover:text-content"><Copy className="h-3.5 w-3.5" />{copyDone ? "Copied" : "Invite"}</button>
        </div>
      </header>

      {status === "error" && <Alert tone="danger" title="Couldn’t connect to this room">{notice ?? "Check your sign-in and the room server, then try reconnecting."}</Alert>}
      {notice && status !== "error" && <Alert tone="info" className="flex items-start justify-between gap-3"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)} className="shrink-0 rounded px-1 text-content-muted hover:text-content">×</button></Alert>}

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.45fr)_minmax(350px,0.75fr)]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-surface-border bg-surface-muted/55">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border px-4 py-3">
            <div className="flex items-center gap-2"><Code2 className="h-4 w-4 text-ice-300" /><h2 className="text-sm font-bold">Shared code</h2><Badge tone="neutral">{language}</Badge></div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] text-content-muted"><span className={cn("h-1.5 w-1.5 rounded-full", editorId ? "bg-brand-300" : "bg-ice-300")} /> {editorId ? `${editorName ?? "A classmate"} editing` : "View-only"}</span>
              <Button type="button" size="sm" variant="outline" onClick={takeEditor} title={editing ? "Release shared-code editing access" : "Request access to edit the shared snippet"}>
                {editing ? <><Check className="h-3.5 w-3.5" /> Release edit</> : <><Code2 className="h-3.5 w-3.5" /> Ask to edit</>}
              </Button>
              <Button type="button" size="sm" onClick={runSharedCode} loading={running} title="Run the shared snippet in your private sandbox">
                {!running && <Play className="h-3.5 w-3.5" />} Run shared
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border bg-surface/55 px-4 py-2">
            <p className="inline-flex items-center gap-2 text-[10px] text-content-muted"><LockKeyhole className="h-3.5 w-3.5 text-ice-300" aria-hidden="true" /> {editing ? "You have edit access. Changes sync to this room." : "You’re viewing the shared snippet. Take edit access to change it."}</p>
            <Select value={language} onChange={(event) => { setLanguage(event.target.value); setCodeDirty(true); }} disabled={!editing} aria-label="Shared code language" className="h-8 w-auto min-w-32 text-xs">
              {LANGUAGES.map((entry) => <option key={entry.code} value={entry.code}>{entry.label}</option>)}
            </Select>
          </div>
          <Textarea
            value={sharedCode}
            onChange={(event) => { setSharedCode(event.target.value.slice(0, 12_000)); setCodeDirty(true); }}
            readOnly={!editing}
            aria-label={editing ? "Edit shared source code" : "View shared source code"}
            aria-describedby="room-code-access-help"
            spellCheck={false}
            className={cn("min-h-[320px] resize-y rounded-none border-0 bg-[#0b1220] p-4 font-mono text-xs leading-6 text-slate-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 sm:min-h-[420px]", !editing && "cursor-default")}
          />
          <p id="room-code-access-help" className="sr-only">Shared code is read-only unless you have edit access. Running the code runs it in your own sandbox.</p>
          {runResult && <div className="border-t border-surface-border bg-surface p-4"><div className="flex flex-wrap items-center gap-2"><Badge tone={runResult.status === "ACCEPTED" ? "success" : "warning"}>{runResult.status.replaceAll("_", " ")}</Badge><span className="text-xs text-content-muted">Your sandbox · {runResult.executionTimeMs} ms</span></div><pre className="mt-3 max-h-36 overflow-auto rounded-xl border border-surface-border bg-[#0b1220] p-3 font-mono text-xs text-slate-100">{runResult.stdout.trim().length > 0 ? runResult.stdout : runResult.stderr.trim().length > 0 ? runResult.stderr : runResult.compileOutput.trim().length > 0 ? runResult.compileOutput : runResult.errorMessage ? runResult.errorMessage : runResult.status === "ACCEPTED" ? "Program finished successfully with no output." : "(no output)"}</pre></div>}
        </section>

        <aside className="grid min-h-[580px] gap-4 lg:grid-rows-[auto_minmax(300px,0.8fr)_minmax(300px,1fr)] 2xl:min-h-0">
          <section className="rounded-2xl border border-surface-border bg-surface-muted/55 p-4">
            <div className="flex items-center justify-between"><div><h2 className="text-sm font-bold">In this room</h2><p className="mt-0.5 text-[10px] text-content-muted">Presence is live while connected</p></div><Badge tone="info"><UsersRound className="h-3 w-3" /> {activeParticipants.length}</Badge></div>
            <div className="mt-3 flex flex-wrap gap-2">
              {activeParticipants.map((person) => {
                const media = (person as Participant & { media?: { audio: boolean; video: boolean; screen: boolean } }).media;
                const isSpeaking = speakingId === person.id;
                const isMe = person.id === self?.id;
                const remote = remoteStreams.find((item) => item.userId === person.id)?.stream ?? null;
                return (
                  <div key={person.id} className={cn("relative flex min-w-[130px] flex-1 items-center gap-2 rounded-xl border p-2.5", isSpeaking ? "border-emerald-300/35 bg-emerald-300/[0.07]" : "border-surface-border bg-surface/55")}>
                    {remote ? <span className="h-8 w-8 overflow-hidden rounded-full"><VideoTile stream={remote} label={`${person.name} camera`} /></span> : <Avatar person={person} speaking={isSpeaking} small />}
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{person.name}{isMe ? " · you" : ""}</p><p className="mt-0.5 flex items-center gap-1 text-[9px] text-content-muted">{isSpeaking ? <><AudioLines className="h-3 w-3 text-emerald-300" /> Has the floor</> : media?.screen ? <><ScreenShare className="h-3 w-3 text-ice-300" /> Sharing screen</> : media?.audio ? <><Mic className="h-3 w-3 text-emerald-300" /> Mic on</> : "Listening"}</p></div>
                    {media?.video && !remote && <Camera className="h-3.5 w-3.5 text-content-muted" aria-label="Camera on" />}
                    {isSpeaking && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-emerald-300" aria-label="Active speaker" />}
                  </div>
                );
              })}
              {participants.length === 0 && <p className="text-xs text-content-muted">Waiting for the first classmate to join…</p>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-surface-border pt-3">
              <Button type="button" size="sm" variant={audioOn ? "secondary" : "outline"} onClick={toggleAudio} title={audioOn ? "Turn microphone off" : "Turn microphone on"} aria-pressed={audioOn}>{audioOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}{audioOn ? "Mic on" : "Join audio"}</Button>
              <Button type="button" size="sm" variant={cameraOn ? "secondary" : "outline"} onClick={toggleCamera} title={cameraOn ? "Turn camera off" : "Turn camera on"} aria-pressed={cameraOn}>{cameraOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}{cameraOn ? "Camera on" : "Camera"}</Button>
              <Button type="button" size="sm" variant={sharing ? "secondary" : "outline"} onClick={toggleScreenShare} title={sharing ? "Stop screen sharing" : "Share a window or screen"} aria-pressed={sharing}>{sharing ? <ScreenShareOff className="h-3.5 w-3.5" /> : <ScreenShare className="h-3.5 w-3.5" />}{sharing ? "Stop share" : "Share screen"}</Button>
              <Button type="button" size="sm" variant={speakingId === self?.id ? "secondary" : "ghost"} onClick={toggleFloor} title={speakingId === self?.id ? "Stop indicating you are speaking" : "Let the room know you have the floor"} aria-pressed={speakingId === self?.id}>{speakingId === self?.id ? <AudioLines className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}{speakingId === self?.id ? "You’re speaking" : "Take the floor"}</Button>
            </div>
            {localVideoStream && <div className="relative mt-3 aspect-video overflow-hidden rounded-xl border border-surface-border bg-[#0b1220]"><VideoTile id="local-room-video" stream={localVideoStream} muted label={sharing ? "Your screen-share preview" : "Your camera preview"} /><span className="absolute bottom-2 left-2 rounded-md bg-slate-950/75 px-2 py-1 text-[9px] font-bold text-white">{sharing ? "SCREEN SHARE · ONLY WHILE ACTIVE" : "YOUR CAMERA PREVIEW"}</span></div>}
          </section>

          <section className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-muted/55">
            <div className="flex items-center justify-between border-b border-surface-border px-4 py-3"><div><h2 className="text-sm font-bold">Room chat</h2><p className="mt-0.5 text-[10px] text-content-muted">Keep the conversation kind and on-topic.</p></div><MessageCircle className="h-4 w-4 text-violet-300" /></div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite" aria-label="Room chat messages">
              {messages.length === 0 ? <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 text-center"><MessageCircle className="h-5 w-5 text-content-muted"/><p className="text-xs text-content-muted">Say hi or ask the question that brought you here.</p></div> : messages.map((entry) => <article key={entry.id} className="rounded-xl border border-surface-border bg-surface/60 p-2.5"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold">{entry.name}{entry.userId === self?.id ? " · you" : ""}</span><time className="text-[9px] text-content-muted">{new Date(entry.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-content-muted">{entry.text}</p></article>)}
            </div>
            <form onSubmit={sendChat} className="flex items-end gap-2 border-t border-surface-border p-3"><label htmlFor="room-chat-input" className="sr-only">Write a room message</label><Textarea id="room-chat-input" value={message} onChange={(event) => setMessage(event.target.value.slice(0, 2000))} rows={2} maxLength={2000} placeholder="Ask a question or share a thought…" className="min-h-[58px] resize-none text-xs"/><Button type="submit" size="icon" aria-label="Send message" disabled={!message.trim()} loading={chatBusy}><Send className="h-4 w-4" /></Button></form>
          </section>
        </aside>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-muted/30 px-4 py-3 text-[10px] text-content-muted"><span className="inline-flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-brand-300" /> Be generous with questions. Share credit when a classmate helps.</span><span className="inline-flex items-center gap-1.5"><Radio className="h-3 w-3 text-emerald-300" /> Room updates are live</span></footer>
    </div>
  );
}
