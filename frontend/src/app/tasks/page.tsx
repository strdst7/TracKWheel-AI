"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { TaskCard } from "@/components/task-card";
import { Card, CardBody } from "@/components/ui/card";
import type { TaskStatus } from "@/lib/types";
import { useOps } from "@/store/ops";

type Filter = "open" | "all" | "done";

const OPEN_STATUSES: TaskStatus[] = ["created", "assigned", "accepted"];
const DONE_STATUSES: TaskStatus[] = ["completed", "cancelled"];

const EMPTY_MESSAGE: Record<Filter, string> = {
  open: "No open tasks. Trigger the Ward B surge and dispatch the AI plan.",
  all: "No tasks yet. Trigger the Ward B surge and dispatch the AI plan.",
  done: "No finished tasks yet. Complete a dispatched task to close the loop.",
};

const isOpen = (status: TaskStatus) => OPEN_STATUSES.includes(status);
const isDone = (status: TaskStatus) => DONE_STATUSES.includes(status);

export default function TasksPage() {
  const { state, mode, busy, advanceTask } = useOps();
  const [filter, setFilter] = useState<Filter>("open");

  // The pushed snapshot is the single source of truth: this view never fetches
  // /api/tasks separately, so it can never diverge from the WebSocket state.
  if (!state) return null;

  const openCount = state.tasks.filter((task) => isOpen(task.status)).length;
  const inProgressCount = state.tasks.filter(
    (task) => task.status === "assigned" || task.status === "accepted",
  ).length;
  const completedCount = state.tasks.filter((task) => task.status === "completed").length;

  // Open work first, newest first inside each group, so a growing surge queue
  // stays actionable at the top.
  const sorted = [...state.tasks].sort((a, b) => {
    const group = Number(isOpen(b.status)) - Number(isOpen(a.status));
    if (group !== 0) return group;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const visible =
    filter === "open"
      ? sorted.filter((task) => isOpen(task.status))
      : filter === "done"
        ? sorted.filter((task) => isDone(task.status))
        : sorted;

  const tabs: Array<{ id: Filter; label: string; count: number }> = [
    { id: "open", label: "Open", count: openCount },
    { id: "all", label: "All", count: state.tasks.length },
    { id: "done", label: "Done", count: state.tasks.filter((task) => isDone(task.status)).length },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Workforce coordination"
        title="Workforce"
        description="The dispatch board for the staff who move equipment between zones. Assign, accept and complete the tasks the AI planner dispatches."
      />

      {mode !== "live" ? (
        <p className="mb-3 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-[11px] text-ink-soft">
          Offline snapshot — reconnect the API to act
        </p>
      ) : null}

      <section className="mb-4 grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Open</p>
          <p className="num mt-1 text-2xl font-semibold text-ink">{openCount}</p>
          <p className="text-[10px] text-ink-muted">waiting on the team</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">In progress</p>
          <p className="num mt-1 text-2xl font-semibold text-brand">{inProgressCount}</p>
          <p className="text-[10px] text-ink-muted">assigned or accepted</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Completed</p>
          <p className="num mt-1 text-2xl font-semibold text-healthy">{completedCount}</p>
          <p className="text-[10px] text-ink-muted">stock reconciled</p>
        </Card>
      </section>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={
              filter === tab.id
                ? "rounded-full bg-ink px-3 py-1 text-[11px] font-medium text-white"
                : "rounded-full bg-white px-3 py-1 text-[11px] font-medium text-ink-soft ring-1 ring-line hover:bg-canvas"
            }
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {visible.length > 0 ? (
        <div className="space-y-3">
          {visible.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              busy={busy === task.id}
              onAdvance={advanceTask}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardBody className="flex flex-col items-center gap-2 pt-5 pb-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
              <ClipboardList className="size-5" />
            </span>
            <p className="text-sm font-semibold text-ink">No tasks in this view</p>
            <p className="max-w-md text-[12px] leading-relaxed text-ink-muted">{EMPTY_MESSAGE[filter]}</p>
          </CardBody>
        </Card>
      )}
    </>
  );
}
