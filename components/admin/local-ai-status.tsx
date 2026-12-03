"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CircleAlert, Cpu, HardDrive, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";

interface LocalAIStatus {
  provider: "local";
  runtime: "ollama" | "vllm";
  model: string;
  endpointHost: string;
  available: boolean;
  modelPresent: boolean;
  gpuAccelerated: boolean | null;
  detail: string;
}

export function LocalAIStatusCard() {
  const [status, setStatus] = useState<LocalAIStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/ai/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Couldn’t load local AI status.");
      setStatus(await response.json() as LocalAIStatus);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Local AI status is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <Card className="mt-6 overflow-hidden border-ice-400/20 bg-gradient-to-br from-ice-400/[0.06] to-violet-500/[0.06]">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-ice-300">Private inference</p><CardTitle className="mt-1 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Local AI service</CardTitle></div>
        <Button type="button" variant="outline" size="sm" onClick={() => void refresh()} disabled={loading} title="Check local inference health">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {loading && !status ? <p className="text-sm text-content-muted">Checking the local model server…</p> : error ? <div className="flex items-center gap-2 text-sm text-coral-200"><CircleAlert className="h-4 w-4" />{error}</div> : status ? (
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={status.available && status.modelPresent ? "success" : "warning"}>{status.available ? status.modelPresent ? "Model ready" : "Model not pulled" : "Service offline"}</Badge>
                <Badge tone="neutral">{status.runtime}</Badge>
                <Badge tone="neutral">{status.endpointHost} · private</Badge>
              </div>
              <p className="mt-3 font-mono text-sm text-content">{status.model}</p>
              <p className="mt-1 text-xs leading-5 text-content-muted">{status.detail} Model selection is environment-only; this page never downloads or changes models.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface/65 px-2.5 py-2 text-[10px] font-semibold text-content-muted"><Activity className="h-3.5 w-3.5 text-ice-300" /> {status.available ? "Server reachable" : "No local connection"}</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface/65 px-2.5 py-2 text-[10px] font-semibold text-content-muted">{status.gpuAccelerated === null ? <HardDrive className="h-3.5 w-3.5 text-violet-300" /> : <Cpu className="h-3.5 w-3.5 text-brand-300" />}{status.gpuAccelerated === null ? "GPU status after load" : status.gpuAccelerated ? "GPU inference active" : "CPU inference active"}</span>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
