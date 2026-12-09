"use client";

import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";

import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Package,
  Plus,
  QrCode,
  Radio,
  UserRound,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { HOSPITAL_ZONES } from "@/lib/ai-engine";
import {
  Badge,
  Button,
  Dialog,
  PageHeading,
  Panel,
  type Tone,
} from "@/components/ui/clinical";

const STAFF = [
  "Marcus Vance (Mobility Lead)",
  "Elena Rostova (Clinical Supply)",
  "Devon Brooks (Rapid Porter)",
  "Priya Nair (Biomed Ops)",
];
const STATES = ["Created", "Assigned", "Accepted", "Completed"] as const;
const STATE_TONES: Record<string, Tone> = {
  Created: "neutral",
  Assigned: "primary",
  Accepted: "warning",
  Completed: "success",
};

export default function TasksPage() {
  const {
    tasks,
    createCustomTask,
    updateTaskStatus,
    actionLoading,
    storyPlaying,
  } = useTrackWiseStore();
  const { t, lang } = useLanguage();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState<string | null>(null);
  const [source, setSource] = useState("Ward C");
  const [target, setTarget] = useState("Ward B");
  const [type, setType] = useState("Wheelchair");
  const [quantity, setQuantity] = useState(4);
  const [priority, setPriority] = useState("HIGH");
  const [staff, setStaff] = useState("Unassigned");
  const [formError, setFormError] = useState("");
  const busy = Boolean(actionLoading) || storyPlaying;
  const autoTitle =
    lang === "ms"
      ? `Pindahkan ${quantity} ${t(type).toLowerCase()} dari ${locationLabel(source, lang)} ke ${locationLabel(target, lang)}`
      : `Transfer ${quantity} ${type.toLowerCase()}${quantity === 1 ? "" : "s"} from ${source} to ${target}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (source === target) {
      setFormError(t("Choose a different destination for this transfer."));
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 12) {
      setFormError(t("Enter a whole quantity between 1 and 12."));
      return;
    }
    setFormError("");
    await createCustomTask({
      title: (title ?? autoTitle).trim(),
      assignedTo: staff,
      priority,
      sourceLocation: source,
      targetLocation: target,
      assetType: type,
      quantity,
    });
    setCreating(false);
    setTitle(null);
  };

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow={t("Workforce coordination")}
        title={t("Workforce tasks")}
        description={t(
          "Turn recommendations into action. Assign, move, and verify equipment in one place.",
        )}
        actions={
          <Button
            onClick={() => {
              setFormError("");
              setCreating(true);
            }}
            disabled={busy}
          >
            <Plus size={14} />
            {t("Create task")}
          </Button>
        }
      />
      <div className="metric-grid">
        {STATES.map((state) => (
          <Panel key={state} className="metric-card">
            <div className="metric-heading">
              <span>
                {state === "Created"
                  ? t("Awaiting assignment")
                  : state === "Assigned"
                    ? t("Assigned to staff")
                    : state === "Accepted"
                      ? t("Transfers in progress")
                      : t("Verified completions")}
              </span>
              <Badge tone={STATE_TONES[state]} dot>
                {t(state)}
              </Badge>
            </div>
            <div className="metric-main">
              <span className="metric-number">
                {tasks
                  .filter((task) => task.status === state)
                  .length.toString()
                  .padStart(2, "0")}
              </span>
              <span className="metric-denominator">{t("tasks")}</span>
            </div>
            <p className="metric-footer">
              {state === "Created"
                ? t("Ready for dispatch")
                : state === "Assigned"
                  ? t("Waiting for porter acceptance")
                  : state === "Accepted"
                    ? t("Equipment is on the move")
                    : t("Inventory updated on arrival")}
            </p>
          </Panel>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-600">
          <ClipboardList size={14} />
          {t("Operational board")}
          <span className="ml-1 text-[10px] font-normal text-neutral-400">
            {tasks.length} {t("total tasks")}
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] text-neutral-400">
          <Radio size={12} />
          {t("Reader-verified workflow")}
        </span>
      </div>
      <div className="task-board">
        {STATES.map((state) => {
          const column = tasks.filter((task) => task.status === state);
          return (
            <section
              key={state}
              className="task-column"
              aria-label={`${t(state)} ${t("tasks")}`}
            >
              <div className="task-column-heading">
                <span className="flex items-center gap-2">
                  <span
                    className={`status-dot ${state === "Completed" ? "text-success" : state === "Accepted" ? "text-amber-500" : state === "Assigned" ? "text-primary" : "text-neutral-400"}`}
                  />
                  {t(state)}
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[9px] text-neutral-400">
                  {column.length}
                </span>
              </div>
              {column.length ? (
                column.map((task) => (
                  <article key={task.id} className="task-card">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-[9px] text-neutral-400">
                        TASK-{task.id.toString().padStart(3, "0")}
                      </span>
                      <Badge
                        tone={
                          task.priority === "CRITICAL"
                            ? "danger"
                            : task.priority === "HIGH"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {task.priority === "CRITICAL"
                          ? t("Critical")
                          : task.priority === "HIGH"
                            ? t("High")
                            : t("Medium")}
                      </Badge>
                    </div>
                    <h3>{localizeDynamic(task.title, lang)}</h3>
                    <div className="mt-3 space-y-2 text-[10px] text-neutral-500">
                      <p className="flex items-center gap-1.5">
                        <MapPin size={11} />
                        <span>{locationLabel(task.sourceLocation, lang)}</span>
                        <ArrowRight size={10} />
                        <span>{locationLabel(task.targetLocation, lang)}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Package size={11} />
                        {task.quantity} × {t(task.assetType)}
                      </p>
                    </div>
                    <div className="my-3 flex items-center gap-2 border-t border-border pt-3">
                      <span className="mini-avatar">
                        {task.assignedTo === "Unassigned" ? (
                          <UserRound size={11} />
                        ) : (
                          task.assignedTo
                            .split(" ")
                            .slice(0, 2)
                            .map((name) => name.charAt(0))
                            .join("")
                        )}
                      </span>
                      <span
                        className="text-[10px] text-neutral-500"
                        title={task.assignedTo}
                      >
                        {task.assignedTo.split(" (")[0]}
                      </span>
                    </div>
                    {state === "Created" && (
                      <label className="block text-[10px] text-muted">
                        {t("Assign to")}
                        <select
                          aria-label={`${t("Assign task")} ${task.id}`}
                          disabled={busy}
                          defaultValue=""
                          onChange={(event) => {
                            if (event.target.value)
                              void updateTaskStatus(
                                task.id,
                                "Assigned",
                                event.target.value,
                              );
                          }}
                          className="mt-1.5 w-full border border-border bg-white px-2 text-[10px]"
                        >
                          <option disabled value="">
                            {t("Select a team member")}
                          </option>
                          {STAFF.map((person) => (
                            <option key={person}>{person}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    {state === "Assigned" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        disabled={busy}
                        onClick={() =>
                          void updateTaskStatus(task.id, "Accepted")
                        }
                      >
                        <QrCode size={12} />
                        {t("Accept & scan out")}
                      </Button>
                    )}
                    {state === "Accepted" && (
                      <Button
                        size="sm"
                        variant="success"
                        className="w-full"
                        disabled={busy}
                        onClick={() =>
                          void updateTaskStatus(task.id, "Completed")
                        }
                      >
                        <Radio size={12} />
                        {t("Verify arrival")}
                      </Button>
                    )}
                    {state === "Completed" && (
                      <span className="flex items-center gap-1.5 text-[9px] text-success">
                        <CheckCircle2 size={12} />
                        {t(task.verificationMethod)}
                      </span>
                    )}
                  </article>
                ))
              ) : (
                <div className="flex min-h-[120px] flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300/70 p-4 text-center">
                  <ClipboardList size={20} className="mb-2 text-neutral-300" />
                  <span className="text-[10px] text-neutral-400">
                    {t("No")} {t(state).toLowerCase()} {t("tasks")}
                  </span>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="flex items-center gap-2 text-[10px] text-muted">
        <CheckCircle2 size={13} className="text-success" />
        {t(
          "Completed transfers update the live inventory and recalculate the receiving ward’s risk.",
        )}
      </div>

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title={t("Create a workforce task")}
        description={t(
          "Coordinate an equipment transfer between clinical zones.",
        )}
      >
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-xs font-medium">
            {t("Task description")}
            <input
              required
              maxLength={200}
              value={title ?? autoTitle}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-2 w-full border border-border px-3 py-2.5 text-xs"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium">
              {t("From")}
              <select
                value={source}
                onChange={(event) => setSource(event.target.value)}
                className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
              >
                {HOSPITAL_ZONES.map((zone) => (
                  <option key={zone}>{locationLabel(zone, lang)}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              {t("To")}
              <select
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
              >
                {HOSPITAL_ZONES.map((zone) => (
                  <option key={zone}>{zone}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              {t("Equipment type")}
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
              >
                {[
                  "Wheelchair",
                  "Emergency Cart",
                  "Portable Medical Equipment",
                ].map((value) => (
                  <option key={value}>{t(value)}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              {t("Quantity")}
              <input
                type="number"
                min={1}
                max={12}
                required
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className="mt-2 w-full border border-border px-3 py-2 text-xs"
              />
            </label>
            <label className="text-xs font-medium">
              {t("Priority")}
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
              >
                <option value="MEDIUM">{t("Medium")}</option>
                <option value="HIGH">{t("High")}</option>
                <option value="CRITICAL">{t("Critical")}</option>
              </select>
            </label>
            <label className="text-xs font-medium">
              {t("Assign to")}
              <select
                value={staff}
                onChange={(event) => setStaff(event.target.value)}
                className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
              >
                <option value="Unassigned">{t("Assign later")}</option>
                {STAFF.map((person) => (
                  <option key={person}>{person}</option>
                ))}
              </select>
            </label>
          </div>
          {formError && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft p-3 text-xs text-danger"
            >
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setCreating(false)}>
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              <Plus size={13} />
              {t("Create task")}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
