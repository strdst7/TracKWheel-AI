"use client";

import { CheckCircle2, Clock3, Radio, Users } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { TaskCard } from "@/components/task-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useOps } from "@/store/ops";
import type { Task, TaskStatus } from "@/lib/types";

const COLUMNS: Array<{ id: TaskStatus; label: string; hint: string; tone: string }> = [
  { id: "created", label: "Created", hint: "AI plan accepted", tone: "bg-ink" },
  { id: "assigned", label: "Assigned", hint: "Pushed to a technician", tone: "bg-warn" },
  { id: "accepted", label: "Accepted", hint: "Technician en route", tone: "bg-brand" },
  { id: "completed", label: "Completed", hint: "Stock reconciled", tone: "bg-healthy" },
];

export default function TasksPage() {
  const { state, busy, advanceTask } = useOps();
  if (!state) return null;

  const tasks = state.tasks;
  const completed = tasks.filter((t) => t.status === "completed");
  const active = tasks.filter((t) => ["created", "assigned", "accepted"].includes(t.status));

  return (
    <>
      <PageHeader
        eyebrow="Workforce coordination"
        title="Task board"
        description="A prediction is only worth the action it triggers. Each AI plan becomes a dispatched task with an owner, an ETA and an SLA — accepted and closed on the ward."
        right={
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] text-ink-muted">
            <Radio className="size-3 text-brand" />
            <span className="num text-ink">{active.length}</span> in flight
          </span>
        }
      />

      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Technicians on shift" value="5" hint="Logistics pool · Level 3" />
        <StatCard icon={Clock3} label="Median accept time" value="38 s" hint="Measured from dispatch to accept" />
        <StatCard
          icon={CheckCircle2}
          label="Completion rate"
          value={`${tasks.length ? Math.round((completed.length / Math.max(tasks.length, 1)) * 100) : 100}%`}
          hint={`${completed.length} of ${tasks.length} tasks closed on the ward`}
        />
        <StatCard
          icon={Radio}
          label="Handset link"
          value={`${state.telemetry.latency_ms} ms`}
          hint={`${state.telemetry.label} · ${state.telemetry.connected_devices} devices`}
        />
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => {
          const items: Task[] = tasks.filter((task) => task.status === column.id);
          return (
            <div key={column.id} className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", column.tone)} />
                  <div>
                    <p className="text-[12px] font-semibold text-ink">{column.label}</p>
                    <p className="text-[9px] text-ink-muted">{column.hint}</p>
                  </div>
                </div>
                <Badge tone="neutral">{items.length}</Badge>
              </div>
              <div className="space-y-2.5">
                {items.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    busy={busy === task.id}
                    onAdvance={(id, status) => void advanceTask(id, status)}
                  />
                ))}
                {items.length === 0 ? (
                  <Card>
                    <CardBody className="py-8 text-center text-[11px] text-ink-muted">Nothing here yet</CardBody>
                  </Card>
                ) : null}
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="flex items-start gap-3 p-4">
      <span className="flex size-8 items-center justify-center rounded-lg bg-canvas text-ink-soft">
        <Icon className="size-4" />
      </span>
      <div>
        <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">{label}</p>
        <p className="num text-xl font-semibold text-ink">{value}</p>
        <p className="text-[10px] text-ink-muted">{hint}</p>
      </div>
    </Card>
  );
}
