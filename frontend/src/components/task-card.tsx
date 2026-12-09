"use client";

import { ArrowRight, Check, CheckCheck, Clock3, Loader2, PackageCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, timeAgo } from "@/lib/utils";
import type { Task, TaskStatus } from "@/lib/types";

const STEPS: Array<{ id: TaskStatus; label: string }> = [
  { id: "created", label: "Created" },
  { id: "assigned", label: "Assigned" },
  { id: "accepted", label: "Accepted" },
  { id: "completed", label: "Done" },
];

const PRIORITY_TONE: Record<string, "critical" | "warn" | "brand" | "neutral"> = {
  P1: "critical",
  P2: "warn",
  P3: "brand",
  P4: "neutral",
};

export function TaskCard({
  task,
  busy,
  onAdvance,
}: {
  task: Task;
  busy?: boolean;
  onAdvance?: (id: string, status: TaskStatus) => void;
}) {
  const index = STEPS.findIndex((s) => s.id === task.status);
  const active = task.status !== "cancelled";

  // Transition trail: every timestamp comes from the backend task, and an
  // entry renders only when the timestamp exists (timeAgo takes a string).
  const transitions: Array<{ label: string; at: string | null }> = [
    { label: "Created", at: task.created_at },
    { label: "Assigned", at: task.assigned_at },
    { label: "Accepted", at: task.accepted_at },
    { label: "Done", at: task.completed_at },
  ];

  return (
    <article className="animate-rise rounded-xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={PRIORITY_TONE[task.priority] ?? "neutral"}>{task.priority}</Badge>
          <Badge
            tone={
              task.status === "completed"
                ? "healthy"
                : task.status === "accepted"
                  ? "brand"
                  : task.status === "cancelled"
                    ? "critical"
                    : "neutral"
            }
          >
            {task.status}
          </Badge>
          <span className="num text-[10px] text-ink-muted">{task.id}</span>
        </div>
        <span className="flex items-center gap-1 text-[10px] text-ink-muted">
          <Clock3 className="size-3" />
          SLA {task.sla_minutes}m
        </span>
      </div>

      <h3 className="mt-2 text-[13px] font-semibold text-ink">{task.title}</h3>

      <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-soft">
        <span className="num rounded bg-canvas px-1.5 py-0.5 font-semibold text-ink">{task.quantity}</span>
        <span className="truncate">{task.from_location_name}</span>
        <ArrowRight className="size-3 shrink-0 text-ink-muted" />
        <span className="truncate font-medium text-ink">{task.to_location_name}</span>
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <UserRound className="size-3.5" />
        {task.assigned_to ?? "Unassigned"} · {task.assigned_role}
      </div>

      <ol className="mt-3 flex items-center gap-1">
        {STEPS.map((step, stepIndex) => {
          const done = active && stepIndex <= index;
          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1">
              <span
                className={cn(
                  "flex size-4 items-center justify-center rounded-full border text-[9px]",
                  done ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-ink-muted",
                )}
              >
                {done ? <Check className="size-2.5" /> : stepIndex + 1}
              </span>
              <span
                className={cn(
                  "truncate text-[8px] font-semibold tracking-tight uppercase",
                  done ? "text-ink" : "text-ink-muted",
                )}
              >
                {step.label}
              </span>
              {stepIndex < STEPS.length - 1 ? (
                <span className={cn("h-px flex-1", stepIndex < index ? "bg-ink" : "bg-line")} />
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-ink-muted">
        {transitions.map((entry) =>
          entry.at ? (
            <span key={entry.label}>
              {entry.label} {timeAgo(entry.at)}
            </span>
          ) : null,
        )}
      </div>

      {onAdvance && task.status !== "cancelled" ? (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-3">
          <p className="text-[10px] text-ink-muted">
            {task.recommendation_id ? `AI plan ${task.recommendation_id}` : "Manual dispatch"}
            {task.eta_minutes ? ` · ETA ${task.eta_minutes}m` : ""}
          </p>
          {task.status === "created" ? (
            <Button size="sm" variant="outline" onClick={() => onAdvance(task.id, "assigned")} disabled={busy}>
              <UserRound className="size-3.5" /> Assign
            </Button>
          ) : null}
          {task.status === "assigned" ? (
            <Button size="sm" variant="brand" onClick={() => onAdvance(task.id, "accepted")} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <PackageCheck className="size-3.5" />}
              Accept task
            </Button>
          ) : null}
          {task.status === "accepted" ? (
            <Button size="sm" variant="primary" onClick={() => onAdvance(task.id, "completed")} disabled={busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCheck className="size-3.5" />}
              Confirm transfer
            </Button>
          ) : null}
          {task.status === "completed" ? (
            <span className="flex items-center gap-1 text-[11px] font-medium text-healthy">
              <Check className="size-3.5" /> Stock reconciled by RFID
            </span>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
