"use client";

import { BedDouble, Activity, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import type { WardView } from "@/lib/types";

function toneFor(band: string) {
  if (band === "critical") return { ring: "border-critical/60", bg: "bg-critical-soft", text: "text-critical", dot: "bg-critical" };
  if (band === "at_risk") return { ring: "border-warn/60", bg: "bg-warn-soft", text: "text-amber-700", dot: "bg-warn" };
  return { ring: "border-healthy/50", bg: "bg-healthy-soft", text: "text-green-700", dot: "bg-healthy" };
}

export function FacilityMap({
  wards,
  selected,
  onSelect,
  compact = false,
}: {
  wards: WardView[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-line bg-[#fbfcfd]">
      <div
        className="relative aspect-[16/9] w-full"
        style={{
          backgroundImage:
            "linear-gradient(#eef1f5 1px, transparent 1px), linear-gradient(90deg, #eef1f5 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        <div className="absolute top-[36%] left-[4%] h-[6px] w-[92%] rounded-full bg-line" />
        <div className="absolute top-[6%] left-[49%] h-[88%] w-[6px] rounded-full bg-line" />
        {compact ? null : (
          <span className="absolute top-[37.4%] left-[50%] -translate-x-1/2 rounded-full border border-line bg-white px-2 py-0.5 text-[9px] font-semibold tracking-widest text-ink-muted uppercase">
            corridor
          </span>
        )}
        {compact ? null : (
          <>
            <span className="absolute top-[1.5%] left-[3%] text-[9px] font-semibold tracking-widest text-ink-muted uppercase">
              Level 3 · West
            </span>
            <span className="absolute bottom-[1.5%] left-[3%] text-[9px] font-semibold tracking-widest text-ink-muted uppercase">
              Level 3 · East
            </span>
          </>
        )}

        {wards.map((ward) => {
          const tone = toneFor(ward.band);
          const active = selected === ward.id;
          return (
            <button
              key={ward.id}
              type="button"
              onClick={() => onSelect?.(ward.id)}
              aria-pressed={active}
              className={cn(
                "group absolute overflow-hidden rounded-xl border-2 text-left transition-all duration-300",
                compact ? "p-1.5" : "p-3",
                tone.ring,
                tone.bg,
                active ? "shadow-[0_10px_30px_-12px_rgba(17,17,17,0.35)] ring-2 ring-ink/10" : "hover:-translate-y-0.5 hover:shadow-md",
              )}
              style={{ left: `${ward.x}%`, top: `${ward.y}%`, width: `${ward.w}%`, height: `${ward.h}%` }}
            >
              {compact ? (
                <>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[10px] leading-tight font-semibold text-ink">{ward.name}</span>
                    <span className={cn("num shrink-0 text-[11px] font-semibold", tone.text)}>
                      {ward.risk.toFixed(0)}%
                    </span>
                  </div>
                  <div className="absolute inset-x-2 bottom-2 h-1 w-[calc(100%-16px)] overflow-hidden rounded-full bg-white/70">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        ward.band === "critical" ? "bg-critical" : ward.band === "at_risk" ? "bg-warn" : "bg-healthy",
                      )}
                      style={{ width: `${Math.min(100, ward.risk)}%` }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">{ward.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-muted">
                        <BedDouble className="size-3" />
                        <span className="num">{ward.beds} beds</span>
                        <span className="text-line-strong">·</span>
                        <span className="num">{Math.round(ward.occupancy_ratio * 100)}% full</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {ward.band === "critical" ? (
                        <span className="relative flex size-2.5">
                          <span className={cn("absolute inline-flex size-full rounded-full opacity-75 animate-pulse-ring", tone.dot)} />
                          <span className={cn("relative inline-flex size-2.5 rounded-full", tone.dot)} />
                        </span>
                      ) : (
                        <span className={cn("size-2 rounded-full", tone.dot)} />
                      )}
                      <span className={cn("num text-lg font-semibold", tone.text)}>{ward.risk.toFixed(0)}%</span>
                    </div>
                  </div>

                  <div className="absolute inset-x-3 bottom-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate text-ink-soft">
                        {ward.top_category ?? "No risk"} ·{" "}
                        <span className="num font-semibold text-ink">
                          {ward.available}/{ward.expected_demand}
                        </span>
                      </span>
                      <span className="flex items-center gap-0.5 text-[10px] font-semibold text-ink-muted opacity-0 transition-opacity group-hover:opacity-100">
                        detail <ChevronRight className="size-3" />
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/70">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          ward.band === "critical" ? "bg-critical" : ward.band === "at_risk" ? "bg-warn" : "bg-healthy",
                        )}
                        style={{ width: `${Math.min(100, ward.risk)}%` }}
                      />
                    </div>
                  </div>
                </>
              )}
            </button>
          );
        })}

        <div className="absolute right-3 bottom-2 flex items-center gap-3 rounded-full border border-line bg-white/90 px-3 py-1.5 text-[10px] text-ink-muted backdrop-blur">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-healthy" /> Healthy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-warn" /> At risk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-critical" /> Critical
          </span>
          <span className="flex items-center gap-1.5 border-l border-line pl-3">
            <Activity className="size-3" /> live
          </span>
        </div>
      </div>
    </div>
  );
}
