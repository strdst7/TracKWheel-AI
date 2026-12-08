"use client";

import { useState } from "react";
import { ArrowRight, Building2, Radio, ScanLine, Waypoints } from "lucide-react";

import { CoverageBar } from "@/components/coverage-bar";
import { EventFeed } from "@/components/event-feed";
import { FacilityMap } from "@/components/facility-map";
import { PageHeader } from "@/components/page-header";
import { RiskGauge } from "@/components/risk-gauge";
import { Badge, RiskBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn, timeAgo } from "@/lib/utils";
import { useOps } from "@/store/ops";

export default function DigitalTwinPage() {
  const { state, busy, createTask } = useOps();
  const [selected, setSelected] = useState<string>("ward-b");
  if (!state) return null;

  const ward = state.wards.find((w) => w.id === selected) ?? state.wards[0];
  const cells = state.risks.filter((risk) => risk.location_id === ward.id);
  const wardEvents = state.events.filter((event) => event.location_id === ward.id).slice(0, 5);
  const rec = state.recommendations.find((r) => r.target_location_id === ward.id);

  return (
    <>
      <PageHeader
        eyebrow="Digital twin"
        title="Live facility view"
        description="A zone-by-zone replica of the hospital, coloured by predicted shortage risk. State is pushed from the edge on every RFID transaction — not polled."
        right={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] text-ink-muted">
            <Radio className="size-3 text-brand" />
            <span className="num text-ink">{state.telemetry.latency_ms} ms</span> edge sync
          </span>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader
              title="Facility — Level 3"
              subtitle="Click a zone to inspect its risk cells"
              action={<Badge tone="brand">{state.wards.length} zones</Badge>}
            />
            <CardBody>
              <FacilityMap wards={state.wards} selected={ward.id} onSelect={setSelected} />
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {state.wards.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelected(zone.id)}
                    className={cn(
                      "rounded-lg border px-2.5 py-2 text-left transition-colors",
                      zone.id === ward.id ? "border-ink bg-canvas" : "border-line hover:bg-canvas/50",
                    )}
                  >
                    <p className="truncate text-[11px] font-semibold text-ink">{zone.name}</p>
                    <p className="num text-[10px] text-ink-muted">
                      {zone.critical_categories} critical · {zone.risk.toFixed(0)}%
                    </p>
                  </button>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`${ward.name} — risk cells`}
              subtitle={`${cells.length} monitored categories`}
              action={rec ? <Badge tone="critical">{rec.priority} action</Badge> : <Badge tone="healthy">stable</Badge>}
            />
            <CardBody className="space-y-2">
              {cells.map((cell) => (
                <div key={cell.category_id} className="rounded-lg border border-line/80 px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          cell.band === "critical" ? "bg-critical" : cell.band === "at_risk" ? "bg-warn" : "bg-healthy",
                        )}
                      />
                      <p className="text-[12px] font-semibold text-ink">{cell.category_name}</p>
                      <span className="num text-[10px] text-ink-muted">
                        {cell.confidence * 100 > 0 ? `confidence ${Math.round(cell.confidence * 100)}%` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {cell.time_to_stockout_hours ? (
                        <span className="num text-[10px] text-critical">
                          stock-out in {cell.time_to_stockout_hours.toFixed(1)}h
                        </span>
                      ) : null}
                      <RiskBadge band={cell.band} score={cell.score} />
                    </div>
                  </div>
                  <div className="mt-2">
                    <CoverageBar available={cell.available} demand={cell.expected_demand} band={cell.band} compact />
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-ink-muted">{cell.drivers[0]}</p>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title={ward.name} subtitle={`${ward.beds} beds · ${Math.round(ward.occupancy_ratio * 100)}% occupied`} action={<Building2 className="size-4 text-ink-muted" />} />
            <CardBody className="flex flex-col items-center gap-3">
              <RiskGauge score={ward.risk} size={168} label="Zone risk" />
              <div className="w-full rounded-lg bg-canvas px-3 py-2 text-center">
                <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Primary exposure</p>
                <p className="mt-0.5 text-[13px] font-semibold text-ink">{ward.top_category ?? "—"}</p>
                <p className="num mt-0.5 text-[11px] text-ink-muted">
                  {ward.available} available vs {ward.expected_demand} forecast
                </p>
              </div>
              {rec ? (
                <button
                  type="button"
                  onClick={() => void createTask(rec.id)}
                  disabled={busy === rec.id}
                  className="flex w-full items-center justify-between rounded-lg bg-ink px-3 py-2.5 text-left text-white transition-colors hover:bg-black disabled:opacity-60"
                >
                  <span>
                    <span className="block text-[10px] tracking-widest text-white/60 uppercase">AI intervention</span>
                    <span className="block text-[12px] font-semibold">{rec.title}</span>
                  </span>
                  <ArrowRight className="size-4" />
                </button>
              ) : (
                <div className="w-full rounded-lg bg-healthy-soft px-3 py-2.5 text-center text-[11px] font-medium text-green-700">
                  No intervention required in this zone
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Zone telemetry" subtitle="Most recent reads" action={<ScanLine className="size-3.5 text-ink-muted" />} />
            <CardBody>
              {wardEvents.length ? (
                <EventFeed events={wardEvents} limit={5} />
              ) : (
                <p className="py-4 text-center text-[11px] text-ink-muted">No events in this zone yet.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="How to read the map" subtitle="Colour = predicted shortage risk" action={<Waypoints className="size-3.5 text-ink-muted" />} />
            <CardBody className="space-y-2 text-[11px] leading-relaxed text-ink-soft">
              <p className="flex items-start gap-2">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-healthy" />
                <span>
                  <span className="font-semibold text-ink">Healthy (&lt;35)</span> — available stock covers forecast
                  demand with headroom.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-warn" />
                <span>
                  <span className="font-semibold text-ink">At risk (35–70)</span> — coverage is thinning; the engine may
                  propose a small rebalance.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-critical" />
                <span>
                  <span className="font-semibold text-ink">Critical (70+)</span> — a stock-out is projected inside the
                  shift; a task is generated and staff are notified.
                </span>
              </p>
              <p className="border-t border-line pt-2 text-[10px] text-ink-muted">
                Last update {timeAgo(state.generated_at)} · {state.telemetry.connected_devices} devices ·{" "}
                {state.telemetry.edge_node}
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
