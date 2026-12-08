"use client";

import { useState } from "react";
import { BrainCircuit, CheckCircle2, Gauge, History, Sparkles, TrendingDown } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { RecommendationCard } from "@/components/recommendation-card";
import { CoverageBar } from "@/components/coverage-bar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn, timeAgo } from "@/lib/utils";
import { useOps } from "@/store/ops";

export default function RecommendationsPage() {
  const { state, busy, createTask } = useOps();
  const [filter, setFilter] = useState<"all" | "P1" | "P2" | "P3">("all");
  if (!state) return null;

  const open = state.recommendations.filter((r) => r.status === "open");
  const history = state.history ?? state.recommendations;
  const completed = history.filter((r) => r.status === "completed");
  const visible = filter === "all" ? open : open.filter((r) => r.priority === filter);

  const preventedRisk = completed.reduce((acc, rec) => acc + (rec.risk_before - rec.risk_after), 0);

  return (
    <>
      <PageHeader
        eyebrow="Recommendation engine"
        title="Intervention plans"
        description="Each plan is solved against the same calibrated risk curve that raised the alert: the smallest transfer that restores safe coverage without creating a donor shortage."
        right={
          <div className="flex items-center gap-1 rounded-full border border-line bg-white p-0.5">
            {(["all", "P1", "P2", "P3"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                  filter === option ? "bg-ink text-white" : "text-ink-muted hover:bg-canvas",
                )}
              >
                {option === "all" ? "All" : option}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {visible.length === 0 ? (
            <Card className="p-8 text-center">
              <CheckCircle2 className="mx-auto size-7 text-healthy" />
              <p className="mt-2 text-sm font-semibold text-ink">No open interventions</p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Every monitored cell is inside its safe coverage band. The engine re-evaluates on every scan.
              </p>
            </Card>
          ) : (
            visible.map((rec) => (
              <RecommendationCard key={rec.id} rec={rec} busy={busy === rec.id} onDispatch={(id) => void createTask(id)} />
            ))
          )}

          <Card>
            <CardHeader
              title="Closed loop"
              subtitle="Plans converted into completed workforce tasks"
              action={<History className="size-3.5 text-ink-muted" />}
            />
            <CardBody className="space-y-2">
              {completed.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-ink-muted">Nothing closed yet.</p>
              ) : (
                completed.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-3 rounded-lg border border-line/80 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-ink">{rec.title}</p>
                      <p className="text-[10px] text-ink-muted">
                        risk {rec.risk_before.toFixed(0)}% → {rec.risk_after.toFixed(0)}% · {rec.quantity} {rec.unit} ·{" "}
                        {timeAgo(rec.created_at)}
                      </p>
                    </div>
                    <Badge tone="healthy">
                      <TrendingDown className="size-3" /> -{(rec.risk_before - rec.risk_after).toFixed(0)} pts
                    </Badge>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Model card" subtitle="What produced these plans" action={<BrainCircuit className="size-3.5 text-brand" />} />
            <CardBody className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Demand model R²" value="0.77" />
                <Metric label="Risk curve AUC" value="0.935" />
                <Metric label="MAE" value="0.61 units" />
                <Metric label="Brier score" value="0.091" />
              </div>
              <div className="space-y-2 text-[11px] leading-relaxed text-ink-soft">
                <p>
                  <span className="font-semibold text-ink">Stage 1.</span> Gradient-boosted regression forecasts routine
                  draw per ward and category from hour-of-day, occupancy, criticality and the last six hours of
                  consumption.
                </p>
                <p>
                  <span className="font-semibold text-ink">Stage 2.</span> Live arrivals multiply through a clinical
                  conversion rate, so a surge of 30 patients implies 15 wheelchair requests — not a guess.
                </p>
                <p>
                  <span className="font-semibold text-ink">Stage 3.</span> Coverage feeds a category-calibrated logistic
                  curve fitted on shortage incidents, then the planner searches for the smallest transfer under a 15%
                  residual-risk target.
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Calibration" subtitle="P(shortage) vs coverage" action={<Gauge className="size-3.5 text-ink-muted" />} />
            <CardBody>
              <CalibrationCurve />
              <p className="mt-2 text-[10px] leading-relaxed text-ink-muted">
                The curve is steep by design: at 53% coverage a ward scores 91, at 80% it scores 11. That gap is what
                makes a four-unit move worth doing.
              </p>
            </CardBody>
          </Card>

          <Card className="bg-ink text-white">
            <CardBody className="pt-5">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-white/60 uppercase">Prevented this session</p>
              <p className="num mt-1 text-3xl font-semibold">{completed.length}</p>
              <p className="mt-1 text-[11px] text-white/70">shortages closed by workforce action</p>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-2 text-[11px]">
                <TrendingDown className="size-3.5 text-emerald-300" />
                {preventedRisk.toFixed(0)} risk points removed
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/80 px-2.5 py-2">
      <p className="text-[9px] font-semibold tracking-widest text-ink-muted uppercase">{label}</p>
      <p className="num mt-0.5 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function CalibrationCurve() {
  const points = Array.from({ length: 25 }, (_, index) => {
    const coverage = 0.35 + index * 0.03;
    const risk = 100 / (1 + Math.exp(16.5 * (coverage - 0.673)));
    return { coverage, risk };
  });
  const width = 260;
  const height = 96;
  const path = points
    .map((p, index) => {
      const x = ((p.coverage - 0.35) / 0.75) * width;
      const y = height - (p.risk / 100) * (height - 8) - 4;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const marker = (coverage: number) => {
    const x = ((coverage - 0.35) / 0.75) * width;
    const risk = 100 / (1 + Math.exp(16.5 * (coverage - 0.673)));
    return { x, y: height - (risk / 100) * (height - 8) - 4 };
  };
  const before = marker(8 / 15);
  const after = marker(12 / 15);
  return (
    <div className="rounded-lg bg-canvas/60 p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" aria-label="Risk versus coverage curve">
        <line x1="0" y1={height - 4} x2={width} y2={height - 4} stroke="#d4d8de" strokeWidth="1" />
        <path d={path} fill="none" stroke="#111111" strokeWidth="1.75" />
        <line x1={before.x} y1="0" x2={before.x} y2={height - 4} stroke="#dc2626" strokeDasharray="3 3" strokeWidth="1" />
        <circle cx={before.x} cy={before.y} r="3.2" fill="#dc2626" />
        <line x1={after.x} y1="0" x2={after.x} y2={height - 4} stroke="#22c55e" strokeDasharray="3 3" strokeWidth="1" />
        <circle cx={after.x} cy={after.y} r="3.2" fill="#22c55e" />
        <text x={before.x + 4} y="10" fontSize="7" fill="#dc2626" fontWeight="600">
          8 / 15 · 91%
        </text>
        <text x={after.x - 46} y="10" fontSize="7" fill="#22c55e" fontWeight="600">
          12 / 15 · 11%
        </text>
        <text x="2" y={height - 6} fontSize="6" fill="#7c7c87">
          35% coverage
        </text>
        <text x={width - 40} y={height - 6} fontSize="6" fill="#7c7c87">
          110%
        </text>
      </svg>
    </div>
  );
}
