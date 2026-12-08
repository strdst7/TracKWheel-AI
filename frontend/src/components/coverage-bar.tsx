import { cn } from "@/lib/utils";

export function CoverageBar({
  available,
  demand,
  capacity,
  band = "healthy",
  compact = false,
}: {
  available: number;
  demand: number;
  capacity?: number;
  band?: string;
  compact?: boolean;
}) {
  const max = Math.max(capacity ?? 0, available, demand, 1);
  const coverage = demand === 0 ? 1 : available / demand;
  const fill = band === "critical" ? "bg-critical" : band === "at_risk" ? "bg-warn" : "bg-healthy";
  return (
    <div className={cn("space-y-1.5", compact && "space-y-1")}>
      <div className={cn("relative w-full overflow-hidden rounded-full bg-line", compact ? "h-1.5" : "h-2")}>
        <div
          className={cn("h-full rounded-full transition-all duration-500", fill)}
          style={{ width: `${Math.min(100, (available / max) * 100)}%` }}
        />
        {demand > 0 ? (
          <div
            className="absolute top-0 h-full w-0.5 bg-ink/70"
            style={{ left: `${Math.min(99.5, (demand / max) * 100)}%` }}
            title={`Forecast demand ${demand}`}
          />
        ) : null}
      </div>
      <div className="flex items-center justify-between text-[11px] text-ink-muted">
        <span className="num">
          <span className="font-semibold text-ink">{available}</span> available
        </span>
        <span className="num">
          demand <span className="font-semibold text-ink">{demand}</span> · cover{" "}
          <span className={cn("font-semibold", coverage < 0.8 ? "text-critical" : coverage < 1 ? "text-warn" : "text-healthy")}>
            {Math.round(coverage * 100)}%
          </span>
        </span>
      </div>
    </div>
  );
}
