"use client";

import { ArrowRight, BadgeCheck, Clock3, Loader2, Sparkles, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Recommendation } from "@/lib/types";

const PRIORITY_TONE: Record<string, "critical" | "warn" | "brand" | "neutral"> = {
  P1: "critical",
  P2: "warn",
  P3: "brand",
  P4: "neutral",
};

export function RecommendationCard({
  rec,
  busy,
  onDispatch,
  compact = false,
}: {
  rec: Recommendation;
  busy?: boolean;
  onDispatch?: (id: string) => void;
  compact?: boolean;
}) {
  return (
    <article
      className={cn(
        "animate-rise rounded-xl border border-line bg-white p-4 transition-shadow hover:shadow-[0_8px_24px_-16px_rgba(17,17,17,0.4)]",
        compact && "p-3.5",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Sparkles className="size-3.5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={PRIORITY_TONE[rec.priority] ?? "neutral"}>{rec.priority}</Badge>
              <span className="text-[10px] font-semibold tracking-wide text-ink-muted uppercase">
                {rec.category_name}
              </span>
            </div>
            <h3 className={cn("mt-1.5 font-semibold text-ink", compact ? "text-[13px]" : "text-sm")}>{rec.title}</h3>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="num text-[10px] font-semibold tracking-wide text-ink-muted uppercase">confidence</p>
          <p className="num text-sm font-semibold text-ink">{Math.round(rec.confidence * 100)}%</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 items-center gap-2 rounded-lg bg-canvas/70 px-3 py-2 text-center">
        <div>
          <p className="text-[9px] font-semibold tracking-widest text-ink-muted uppercase">Risk now</p>
          <p className="num text-base font-semibold text-critical">{rec.risk_before.toFixed(0)}%</p>
        </div>
        <div className="flex flex-col items-center">
          <ArrowRight className="size-4 text-ink-muted" />
          <p className="num mt-0.5 text-[10px] text-ink-muted">
            {Math.round(rec.coverage_before * 100)}% → {Math.round(rec.coverage_after * 100)}% cover
          </p>
        </div>
        <div>
          <p className="text-[9px] font-semibold tracking-widest text-ink-muted uppercase">After move</p>
          <p className="num text-base font-semibold text-healthy">{rec.risk_after.toFixed(0)}%</p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-3 text-[11px] text-ink-soft">
        <span className="flex items-center gap-1">
          <Truck className="size-3.5 text-ink-muted" />
          {rec.donor_location_name} → {rec.target_location_name}
        </span>
        <span className="flex items-center gap-1">
          <Clock3 className="size-3.5 text-ink-muted" />
          {rec.handling_minutes} min handling
        </span>
      </div>

      <div
        className={cn(
          "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-canvas px-3 py-1.5 text-[10px] text-ink-muted",
          compact && "py-1",
        )}
      >
        <span className="flex items-center gap-1 font-semibold tracking-wide uppercase">
          <ArrowRight className="size-3" />
          Donor impact
        </span>
        <span className="num">
          {rec.donor_location_name}: {rec.donor_risk_before.toFixed(0)}% → {rec.donor_risk_after.toFixed(0)}% risk
        </span>
        <span className="num">
          {rec.donor_available_before} → {rec.donor_available_after} available
        </span>
      </div>

      {!compact ? (
        <ul className="mt-2.5 space-y-1 border-t border-line/70 pt-2.5">
          {rec.rationale.slice(0, 3).map((line) => (
            <li key={line} className="flex gap-1.5 text-[11px] leading-relaxed text-ink-soft">
              <BadgeCheck className="mt-0.5 size-3 shrink-0 text-healthy" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[10px] text-ink-muted">
          {rec.quantity} {rec.unit} · {rec.available_before} → {rec.available_after} available · forecast{" "}
          {rec.expected_demand}
        </p>
        {onDispatch ? (
          <Button size="sm" variant="primary" onClick={() => onDispatch(rec.id)} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            Dispatch task
          </Button>
        ) : null}
      </div>
    </article>
  );
}
