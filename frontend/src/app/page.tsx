"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  Crosshair,
  Radio,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";

import { CoverageBar } from "@/components/coverage-bar";
import { EventFeed } from "@/components/event-feed";
import { FacilityMap } from "@/components/facility-map";
import { PageHeader } from "@/components/page-header";
import { RecommendationCard } from "@/components/recommendation-card";
import { RiskGauge } from "@/components/risk-gauge";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn, clock, pct } from "@/lib/utils";
import { useOps } from "@/store/ops";

export default function DashboardPage() {
  const { state, busy, createTask } = useOps();
  if (!state) return null;

  const { facility, wards, risks, recommendations, tasks, inventory, telemetry, surges, events } = state;
  const topRisk = risks[0];
  const critical = risks.filter((r) => r.band === "critical");
  const atRisk = risks.filter((r) => r.band === "at_risk");
  const surge = surges[0];
  const activeTask = tasks.find((t) => t.status === "accepted") ?? tasks.find((t) => t.status === "assigned");
  const wheelchairs = inventory.filter((i) => i.category_id === "wheelchair");
  const totalWheelchairs = wheelchairs.reduce((acc, i) => acc + i.available, 0);

  return (
    <>
      <PageHeader
        eyebrow="Predictive operations"
        title="Operations control"
        description="Live inventory state, calibrated shortage risk and the exact transfer that removes it — refreshed on every RFID read."
        right={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] text-ink-muted">
            <Clock className="size-3" />
            <span className="num">{clock(state.generated_at)}</span>
          </span>
        }
      />

      {surge ? (
        <div
          className={cn(
            "animate-rise mb-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3",
            critical.length ? "border-red-200 bg-critical-soft" : "border-green-200 bg-healthy-soft",
          )}
        >
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg text-white",
              critical.length ? "bg-critical" : "bg-healthy",
            )}
          >
            {critical.length ? <TriangleAlert className="size-4" /> : <CheckCircle2 className="size-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("text-[13px] font-semibold", critical.length ? "text-critical" : "text-green-700")}>
              {critical.length
                ? `Surge condition active — ${surge.label}`
                : "Surge mitigated — every ward back inside safe coverage"}
            </p>
            <p className={cn("text-[11px]", critical.length ? "text-red-700/80" : "text-green-700/80")}>
              {surge.arrivals_2h} arrivals forecast across 2h · demand model re-run ·{" "}
              {critical.length
                ? `${critical.length} critical cell${critical.length === 1 ? "" : "s"} detected`
                : `${recommendations.length} lower-priority ${recommendations.length === 1 ? "plan" : "plans"} remain`}
            </p>
          </div>
          <Link
            href="/recommendations"
            className={cn(
              "flex items-center gap-1 text-[11px] font-semibold hover:underline",
              critical.length ? "text-critical" : "text-green-700",
            )}
          >
            {critical.length ? "Review AI plan" : "View closed loop"} <ArrowRight className="size-3" />
          </Link>
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card className="col-span-2 flex items-center gap-4 p-4 lg:col-span-1">
          <RiskGauge score={100 - facility.health} size={84} thickness={8} label="Facility risk" />
          <div>
            <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Facility health</p>
            <p className="num text-2xl font-semibold text-ink">{facility.health.toFixed(1)}</p>
            <p className="mt-0.5 text-[10px] text-ink-muted">of 100 · {risks.length} cells monitored</p>
          </div>
        </Card>

        <Kpi
          icon={Crosshair}
          label="Highest risk"
          value={topRisk ? pct(topRisk.score) : "—"}
          hint={
            topRisk
              ? `${topRisk.location_name.replace("Emergency Department", "ED")} · ${topRisk.category_name}`
              : "no signals"
          }
          tone={topRisk && topRisk.score >= 70 ? "critical" : "warn"}
        />
        <Kpi
          icon={AlertTriangle}
          label="Critical alerts"
          value={String(critical.length)}
          hint={`${atRisk.length} at risk · ${risks.length - critical.length - atRisk.length} healthy`}
          tone={critical.length ? "critical" : "healthy"}
        />
        <Kpi
          icon={Users}
          label="Open tasks"
          value={String(facility.open_tasks)}
          hint={activeTask ? `${activeTask.assigned_to} · ${activeTask.status}` : "no active dispatch"}
          tone="brand"
        />
        <Kpi
          icon={CheckCircle2}
          label="Shortages prevented"
          value={String(facility.shortage_prevented)}
          hint={`${facility.assets_available} of ${facility.assets_total} assets available`}
          tone="healthy"
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="Risk zones"
              subtitle="Calibrated logistic coverage curve · green under 35, red at 70+"
              action={
                <Link href="/digital-twin" className="text-[11px] font-semibold text-brand hover:underline">
                  Digital twin →
                </Link>
              }
            />
            <CardBody className="space-y-2.5">
              {wards.map((ward) => {
                const localRisks = risks.filter((r) => r.location_id === ward.id);
                return (
                  <div key={ward.id} className="rounded-xl border border-line/80 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-full",
                            ward.band === "critical" ? "bg-critical" : ward.band === "at_risk" ? "bg-warn" : "bg-healthy",
                          )}
                        />
                        <p className="truncate text-[13px] font-semibold text-ink">{ward.name}</p>
                        <span className="num hidden text-[10px] text-ink-muted sm:inline">
                          {ward.beds} beds · {Math.round(ward.occupancy_ratio * 100)}%
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[10px] text-ink-muted">{localRisks.length} cells</span>
                        <Badge
                          tone={ward.band === "critical" ? "critical" : ward.band === "at_risk" ? "warn" : "healthy"}
                        >
                          {ward.risk.toFixed(0)}%
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-2">
                      <CoverageBar
                        available={ward.available}
                        demand={ward.expected_demand}
                        band={ward.band}
                        compact
                      />
                    </div>
                  </div>
                );
              })}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="AI recommendations"
              subtitle="Minimal transfer that returns each ward below 15% residual risk"
              action={
                <Link href="/recommendations" className="text-[11px] font-semibold text-brand hover:underline">
                  All {recommendations.length} →
                </Link>
              }
            />
            <CardBody className="space-y-3">
              {recommendations.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg bg-healthy-soft px-3 py-4 text-[12px] text-green-700">
                  <CheckCircle2 className="size-4" /> No action required. Every monitored cell is inside its safe
                  coverage band.
                </div>
              ) : (
                recommendations.slice(0, 2).map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    rec={rec}
                    busy={busy === rec.id}
                    onDispatch={(id) => void createTask(id)}
                  />
                ))
              )}
            </CardBody>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader title="Wheelchair pool" subtitle="Highest-mobility asset class" />
              <CardBody className="space-y-2">
                <div className="flex items-end justify-between">
                  <p className="num text-3xl font-semibold text-ink">{totalWheelchairs}</p>
                  <p className="text-[11px] text-ink-muted">available across {wheelchairs.length} zones</p>
                </div>
                {wheelchairs.map((item) => (
                  <CoverageBar
                    key={item.location_id}
                    available={item.available}
                    demand={item.rolling_6h_mean}
                    capacity={item.total}
                    compact
                    band={
                      item.available < item.rolling_6h_mean * 0.8
                        ? "critical"
                        : item.available < item.rolling_6h_mean
                          ? "at_risk"
                          : "healthy"
                    }
                  />
                ))}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="5G edge loop" subtitle={telemetry.edge_node} />
              <CardBody className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <MiniStat label="Radio RTT" value={`${telemetry.latency_ms} ms`} />
                  <MiniStat label="p95" value={`${telemetry.p95_ms.toFixed(0)} ms`} />
                  <MiniStat label="Jitter" value={`${telemetry.jitter_ms.toFixed(1)} ms`} />
                  <MiniStat label="Reliability" value={`${(telemetry.reliability * 100).toFixed(2)}%`} />
                </div>
                <div className="rounded-lg bg-canvas px-3 py-2">
                  <p className="text-[10px] font-semibold tracking-wide text-ink-muted uppercase">Scan → insight loop</p>
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-ink-soft">
                    <span className="rounded bg-white px-1.5 py-0.5">RFID</span>
                    <ArrowRight className="size-2.5" />
                    <span className="rounded bg-white px-1.5 py-0.5">{telemetry.latency_ms} ms</span>
                    <ArrowRight className="size-2.5" />
                    <span className="rounded bg-white px-1.5 py-0.5">edge AI 4.5 ms</span>
                    <ArrowRight className="size-2.5" />
                    <span className="rounded bg-ink px-1.5 py-0.5 font-semibold text-white">
                      {(telemetry.latency_ms + 4.5 + 2).toFixed(0)} ms
                    </span>
                  </div>
                </div>
                <p className="text-[10px] leading-relaxed text-ink-muted">
                  {telemetry.connected_devices} readers and handsets on the private slice. Every state change above was
                  pushed over this link.
                </p>
              </CardBody>
            </Card>
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Live telemetry" subtitle="RFID · QR · task events" action={<Radio className="size-3.5 text-brand" />} />
            <CardBody>
              <EventFeed events={events} limit={9} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Facility snapshot"
              subtitle="Ward-level risk state"
              action={
                <Link href="/digital-twin" className="text-[11px] font-semibold text-brand hover:underline">
                  Open →
                </Link>
              }
            />
            <CardBody>
              <FacilityMap wards={wards} compact />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Active workforce" subtitle="Tasks in flight" />
            <CardBody className="space-y-2">
              {tasks
                .filter((t) => ["created", "assigned", "accepted"].includes(t.status))
                .slice(0, 3)
                .map((task) => (
                  <div key={task.id} className="flex items-center justify-between gap-2 rounded-lg border border-line/80 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-ink">{task.title}</p>
                      <p className="text-[10px] text-ink-muted">
                        {task.assigned_to} · {task.status}
                      </p>
                    </div>
                    <Badge tone={task.status === "accepted" ? "brand" : "neutral"}>{task.priority}</Badge>
                  </div>
                ))}
              {tasks.filter((t) => ["created", "assigned", "accepted"].includes(t.status)).length === 0 ? (
                <p className="py-2 text-center text-[11px] text-ink-muted">No open tasks</p>
              ) : null}
            </CardBody>
          </Card>
        </div>
      </section>
    </>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Boxes;
  label: string;
  value: string;
  hint: string;
  tone: "critical" | "warn" | "brand" | "healthy";
}) {
  const toneClass =
    tone === "critical"
      ? "bg-critical-soft text-critical"
      : tone === "warn"
        ? "bg-warn-soft text-amber-700"
        : tone === "brand"
          ? "bg-brand-soft text-brand"
          : "bg-healthy-soft text-green-700";
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">{label}</p>
        <span className={cn("flex size-6 items-center justify-center rounded-md", toneClass)}>
          <Icon className="size-3.5" />
        </span>
      </div>
      <p className="num mt-1.5 text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-0.5 truncate text-[10px] text-ink-muted">{hint}</p>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/80 px-2.5 py-1.5">
      <p className="text-[9px] font-semibold tracking-widest text-ink-muted uppercase">{label}</p>
      <p className="num text-[13px] font-semibold text-ink">{value}</p>
    </div>
  );
}
