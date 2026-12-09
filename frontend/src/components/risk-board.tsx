import { CoverageBar } from "@/components/coverage-bar";
import { RiskGauge } from "@/components/risk-gauge";
import { RiskBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { RiskCell } from "@/lib/types";

/**
 * Presentational board for the backend's AI risk cells.
 *
 * Every number, band, confidence, explanation and factor is rendered exactly as
 * pushed by the API/WebSocket snapshot. Nothing here computes risk, demand or
 * coverage - the only arithmetic is formatting a 0..1 confidence as a percent.
 * All strings render as React text nodes so backend-provided text is escaped.
 */
export function RiskBoard({ cells }: { cells: RiskCell[] }) {
  if (cells.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-[12px] font-semibold text-ink">No risk cells yet</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
          The board fills with the first snapshot pushed by the backend.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cells.map((cell) => (
        <Card key={`${cell.location_id}:${cell.category_id}`} className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-semibold text-ink">{cell.location_name}</p>
            <RiskBadge band={cell.band} score={cell.score} />
          </div>

          <div className="flex justify-center">
            <RiskGauge score={cell.score} size={104} label="Risk" />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
            <span className="num">
              <span className="font-semibold text-ink">{cell.available}</span> available
            </span>
            <span className="num">
              <span className="font-semibold text-ink">{cell.expected_demand}</span> forecast
            </span>
            <span className="num">
              <span className="font-semibold text-ink">{cell.shortage}</span> short
            </span>
          </div>

          <CoverageBar available={cell.available} demand={cell.expected_demand} band={cell.band} compact />

          <div className="flex flex-wrap gap-1">
            <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10px] font-medium text-ink-muted">
              Forecast{" "}
              <span className="num font-semibold text-ink">{Math.round(cell.forecast_confidence * 100)}%</span>
            </span>
            <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10px] font-medium text-ink-muted">
              Risk <span className="num font-semibold text-ink">{Math.round(cell.confidence * 100)}%</span>
            </span>
          </div>

          {cell.explanation ? <p className="text-[11px] leading-relaxed text-ink-soft">{cell.explanation}</p> : null}

          {cell.drivers.length ? (
            <ul className="space-y-1">
              {cell.drivers.slice(0, 3).map((driver) => (
                <li key={driver} className="flex gap-1.5 text-[11px] leading-relaxed text-ink-muted">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-muted" />
                  {driver}
                </li>
              ))}
            </ul>
          ) : null}

          {cell.contributions.length ? (
            <div>
              <p className="text-[9px] font-semibold tracking-widest text-ink-muted uppercase">Model factors</p>
              <ul className="mt-1 space-y-0.5">
                {cell.contributions.map((factor) => (
                  <li key={factor} className="text-[10px] leading-relaxed text-ink-muted/80">
                    {factor}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
