"use client";

import Link from "next/link";
import { Accessibility, Building2, ClipboardList, Clock, Radio, Sparkles, type LucideIcon } from "lucide-react";

import { EventFeed } from "@/components/event-feed";
import { PageHeader } from "@/components/page-header";
import { RecommendationCard } from "@/components/recommendation-card";
import { RiskBoard } from "@/components/risk-board";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LOCATIONS } from "@/lib/domain";
import type { AssetStatus, InventoryItem } from "@/lib/types";
import { clock, cn, timeAgo } from "@/lib/utils";
import { useOps } from "@/store/ops";

const STATUS_META: Array<{
  id: AssetStatus;
  label: string;
  tone: "healthy" | "brand" | "warn" | "neutral";
  dot: string;
}> = [
  { id: "available", label: "Available", tone: "healthy", dot: "bg-healthy" },
  { id: "in_use", label: "In use", tone: "brand", dot: "bg-brand" },
  { id: "in_transit", label: "In transit", tone: "warn", dot: "bg-warn" },
  { id: "cleaning", label: "Cleaning", tone: "warn", dot: "bg-warn" },
  { id: "maintenance", label: "Maintenance", tone: "neutral", dot: "bg-ink-muted" },
];

const TASK_TONE: Record<string, "healthy" | "brand" | "warn" | "neutral" | "critical"> = {
  created: "neutral",
  assigned: "warn",
  accepted: "brand",
  completed: "healthy",
  cancelled: "critical",
};

export default function DashboardPage() {
  const { state } = useOps();
  if (!state) return null;

  // Zone order comes from the shared location catalogue; every number is read
  // from the live projection pushed by the backend, never invented here.
  const wheelchairs = LOCATIONS.map((zone) =>
    state.inventory.find((item) => item.location_id === zone.id && item.category_id === "wheelchair"),
  ).filter((item): item is InventoryItem => Boolean(item));

  const openTasks = state.tasks
    .filter((task) => ["created", "assigned", "accepted"].includes(task.status))
    .slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow="Live wheelchair ledger"
        title="Operations control"
        description="Available, in use and total wheelchairs for Ward A, Ward B, Ward C and the Emergency Department — updated on every RFID read."
        right={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] text-ink-muted">
            <Clock className="size-3" />
            <span className="num">{clock(state.generated_at)}</span>
          </span>
        }
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {wheelchairs.map((item) => {
          const otherStates = item.cleaning + item.maintenance + item.in_transit;
          return (
            <Card key={item.location_id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[13px] font-semibold text-ink">{item.location_name}</p>
                <Accessibility className="size-4 shrink-0 text-ink-muted" />
              </div>

              <div className="mt-3 flex items-end gap-1.5">
                <p className="num text-4xl leading-none font-semibold text-ink">{item.available}</p>
                <p className="pb-0.5 text-[11px] text-ink-muted">available</p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-canvas px-2.5 py-1.5">
                  <p className="num text-[13px] font-semibold text-ink">{item.in_use}</p>
                  <p className="text-[9px] font-semibold tracking-wide text-ink-muted uppercase">in use</p>
                </div>
                <div className="rounded-lg bg-canvas px-2.5 py-1.5">
                  <p className="num text-[13px] font-semibold text-ink">{item.total}</p>
                  <p className="text-[9px] font-semibold tracking-wide text-ink-muted uppercase">total</p>
                </div>
              </div>

              {otherStates > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.cleaning > 0 ? <Badge tone="warn">{item.cleaning} cleaning</Badge> : null}
                  {item.maintenance > 0 ? <Badge tone="neutral">{item.maintenance} maintenance</Badge> : null}
                  {item.in_transit > 0 ? <Badge tone="warn">{item.in_transit} transit</Badge> : null}
                </div>
              ) : null}

              <p className="mt-2.5 text-[10px] text-ink-muted">Last read {timeAgo(item.last_scan_at)}</p>
            </Card>
          );
        })}
      </section>

      <section className="mt-4">
        <RiskBoard cells={state.risks} />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="How availability is counted"
              subtitle="Only units in the available state count as stock. Every other state stays visible but never inflates availability."
            />
            <CardBody className="flex flex-wrap items-center gap-2">
              {STATUS_META.map((status) => (
                <Badge key={status.id} tone={status.tone}>
                  <span className={cn("size-1.5 rounded-full", status.dot)} />
                  {status.label}
                  <span className="num normal-case">{fleetCount(wheelchairs, status.id)}</span>
                </Badge>
              ))}
            </CardBody>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            {state.recommendations.length > 0 ? (
              <RecommendationCard rec={state.recommendations[0]} compact />
            ) : (
              <Placeholder
                icon={Sparkles}
                title="AI recommendations"
                message="No open recommendations. Trigger the Ward B surge to see the AI plan."
              />
            )}
            {openTasks.length > 0 ? (
              <Card>
                <CardHeader
                  title="Workforce tasks"
                  subtitle="Dispatched to the logistics team"
                  action={
                    <Link href="/tasks" className="text-[11px] font-medium text-brand hover:underline">
                      View all →
                    </Link>
                  }
                />
                <CardBody className="space-y-2">
                  {openTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium text-ink">{task.title}</p>
                        <p className="truncate text-[10px] text-ink-muted">
                          {task.quantity} {task.category_id} · {task.from_location_name} →{" "}
                          {task.to_location_name}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[10px] text-ink-muted">
                          {task.assigned_to ?? "Unassigned"}
                        </span>
                        <Badge tone={TASK_TONE[task.status] ?? "neutral"}>{task.status}</Badge>
                      </div>
                    </div>
                  ))}
                </CardBody>
              </Card>
            ) : (
              <Placeholder
                icon={ClipboardList}
                title="Workforce tasks"
                message="No open tasks. Dispatch an AI plan to start the loop."
              />
            )}
            <Placeholder icon={Building2} title="Digital twin" message="Twin view arrives in Phase 5." />
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Live telemetry"
              subtitle="RFID · QR · simulator events"
              action={<Radio className="size-3.5 text-brand" />}
            />
            <CardBody>
              <EventFeed events={state.events} limit={10} />
            </CardBody>
          </Card>
        </div>
      </section>
    </>
  );
}

function fleetCount(items: InventoryItem[], status: AssetStatus): number {
  return items.reduce((total, item) => total + countFor(item, status), 0);
}

function countFor(item: InventoryItem, status: AssetStatus): number {
  switch (status) {
    case "available":
      return item.available;
    case "in_use":
      return item.in_use;
    case "in_transit":
      return item.in_transit;
    case "cleaning":
      return item.cleaning;
    case "maintenance":
      return item.maintenance;
  }
}

function Placeholder({
  icon: Icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
}) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-canvas text-ink-muted">
          <Icon className="size-3.5" />
        </span>
        <p className="text-[12px] font-semibold text-ink">{title}</p>
      </div>
      <p className="text-[11px] leading-relaxed text-ink-muted">{message}</p>
    </Card>
  );
}
