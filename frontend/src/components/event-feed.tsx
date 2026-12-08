"use client";

import { ArrowRightLeft, ClipboardCheck, QrCode, Radio, ScanLine, Server, Sparkles } from "lucide-react";

import { cn, timeAgo } from "@/lib/utils";
import type { OpsEvent } from "@/lib/types";

const ICONS: Record<OpsEvent["kind"], typeof Radio> = {
  rfid: Radio,
  qr: QrCode,
  task: ClipboardCheck,
  risk: Sparkles,
  transfer: ArrowRightLeft,
  system: Server,
};

const TONES: Record<OpsEvent["kind"], string> = {
  rfid: "bg-brand-soft text-brand",
  qr: "bg-violet-50 text-violet-600",
  task: "bg-canvas text-ink-soft",
  risk: "bg-warn-soft text-amber-600",
  transfer: "bg-healthy-soft text-green-600",
  system: "bg-canvas text-ink-muted",
};

export function EventFeed({ events, limit = 12 }: { events: OpsEvent[]; limit?: number }) {
  return (
    <ol className="relative space-y-0">
      {events.slice(0, limit).map((event, index) => {
        const Icon = ICONS[event.kind] ?? ScanLine;
        return (
          <li key={event.id} className={cn("animate-rise flex gap-3 py-2.5", index !== 0 && "border-t border-line/70")}>
            <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg", TONES[event.kind])}>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] leading-snug text-ink">{event.message}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-ink-muted">
                <span>{timeAgo(event.created_at)}</span>
                {event.actor ? <span>· {event.actor}</span> : null}
                <span className="flex items-center gap-1">
                  · <span className="num">{event.latency_ms.toFixed(0)} ms</span> edge RTT
                </span>
                <span className="rounded bg-canvas px-1.5 py-0.5 font-semibold tracking-wide uppercase">
                  {event.network_profile}
                </span>
              </div>
            </div>
          </li>
        );
      })}
      {events.length === 0 ? <li className="py-6 text-center text-xs text-ink-muted">Waiting for telemetry…</li> : null}
    </ol>
  );
}
