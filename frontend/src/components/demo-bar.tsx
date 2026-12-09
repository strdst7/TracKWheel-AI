"use client";

import { Activity, Loader2, RotateCcw, Signal, Wifi, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Mode, NetworkTelemetry } from "@/lib/types";

const PROFILES = [
  { id: "5g", label: "5G SA", icon: Zap },
  { id: "4g", label: "LTE", icon: Signal },
  { id: "wifi", label: "Wi-Fi", icon: Wifi },
];

export function DemoBar({
  mode,
  connected,
  surge,
  telemetry,
  busy,
  onSurge,
  onReset,
  onProfile,
}: {
  mode: Mode;
  connected: boolean;
  surge: boolean;
  telemetry: NetworkTelemetry;
  busy: string | null;
  onSurge: () => void;
  onReset: () => void;
  onProfile: (profile: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={cn(
          "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide uppercase",
          mode === "live"
            ? "border-green-200 bg-healthy-soft text-green-700"
            : "border-amber-200 bg-warn-soft text-amber-700",
        )}
        title={
          mode === "live"
            ? "Connected to FastAPI"
            : "Backend unreachable - showing the last snapshot"
        }
      >
        <span className={cn("relative flex size-1.5", connected && "text-green-600")}>
          {connected ? <span className="absolute inline-flex size-full animate-pulse-ring rounded-full bg-healthy" /> : null}
          <span className={cn("relative inline-flex size-1.5 rounded-full", connected ? "bg-healthy" : "bg-warn")} />
        </span>
        {mode === "live" ? "Live API" : "Offline snapshot"}
      </span>

      <div className="flex items-center overflow-hidden rounded-full border border-line bg-white">
        {PROFILES.map((profile) => {
          const Icon = profile.icon;
          const active = telemetry.profile === profile.id;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onProfile(profile.id)}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold tracking-wide uppercase transition-colors",
                active ? "bg-ink text-white" : "text-ink-muted hover:bg-canvas",
              )}
              title={`${profile.label} · ${telemetry.latency_ms} ms`}
            >
              <Icon className="size-3" />
              {profile.label}
            </button>
          );
        })}
      </div>

      <span className="hidden items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-[10px] font-medium text-ink-muted sm:flex">
        <Activity className="size-3 text-brand" />
        <span className="num text-ink">{telemetry.p95_ms.toFixed(0)} ms</span> p95
        <span className="text-line-strong">·</span>
        <span className="num text-ink">{(telemetry.reliability * 100).toFixed(2)}%</span> reliable
      </span>

      <div className="ml-auto flex items-center gap-2">
        {surge ? (
          <Button size="sm" variant="outline" onClick={onReset} disabled={Boolean(busy) || mode !== "live"}>
            {busy === "reset" ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
            Reset scenario
          </Button>
        ) : (
          <Button size="sm" variant="brand" onClick={onSurge} disabled={Boolean(busy) || mode !== "live"}>
            {busy === "surge" ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
            Trigger Ward B surge
          </Button>
        )}
      </div>
    </div>
  );
}
