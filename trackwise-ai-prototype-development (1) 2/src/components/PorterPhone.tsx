"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  MapPin,
  Package,
  QrCode,
  Radio,
  Signal,
  Smartphone,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { Badge, BrandMark } from "@/components/ui/clinical";
import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";

const PORTER = "Marcus Vance (Mobility Lead)";

export function PorterPhone({
  className = "",
  showDashboardLink = true,
}: {
  className?: string;
  showDashboardLink?: boolean;
}) {
  const { tasks, risks, updateTaskStatus, actionLoading, storyPlaying } =
    useTrackWiseStore();
  const { t, lang } = useLanguage();
  const task = tasks.find((item) => item.status !== "Completed");
  const lastDone = tasks.find((item) => item.status === "Completed");
  const wardB = risks.find((risk) => risk.location === "Ward B");
  const lastSeen = useRef<number | null>(null);
  useEffect(() => {
    if (
      task &&
      lastSeen.current !== null &&
      task.id !== lastSeen.current &&
      "vibrate" in navigator
    ) {
      try {
        navigator.vibrate([90, 50, 90]);
      } catch {
        /* Haptics are optional. */
      }
    }
    lastSeen.current = task?.id ?? lastSeen.current ?? 0;
  }, [task]);
  const busy = Boolean(actionLoading) || storyPlaying;

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white text-foreground ${className}`}
    >
      <div className="bg-ink px-5 py-5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark size={27} />
            <span className="text-[15px] font-semibold tracking-tight">
              TrackWheels
            </span>
          </div>
          <span className="flex items-center gap-1.5 text-[9px] text-blue-200">
            <Signal size={12} />
            {t("5G · simulated")}
          </span>
        </div>
        <div className="mt-5 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/10 text-[11px] font-medium">
            MV
          </span>
          <div>
            <p className="text-xs font-medium">Marcus Vance</p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {t("Mobility porter · On shift")}
            </p>
          </div>
          <span className="ml-auto rounded-full bg-emerald-400/10 px-2 py-1 text-[9px] text-emerald-300">
            {t("Available")}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <span className="text-[11px] text-muted">{t("Ward B readiness")}</span>
        <Badge
          tone={
            (wardB?.score ?? 12) >= 75
              ? "danger"
              : (wardB?.score ?? 12) >= 40
                ? "warning"
                : "success"
          }
          dot
        >
          {wardB ? `${wardB.score}% ${t("risk")}` : t("Syncing")}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {wardB?.mitigated && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-100 bg-success-soft p-3 text-[11px] text-success">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{t("Ward B transfer verified. Shortage prevented.")}</span>
          </div>
        )}
        {task ? (
          <div className="flex flex-1 flex-col">
            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow mb-0">{t("Your next assignment")}</p>
              <span className="text-[9px] text-neutral-400">
                TASK-{task.id.toString().padStart(3, "0")}
              </span>
            </div>
            <div className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between">
                <Badge
                  tone={
                    task.priority === "CRITICAL"
                      ? "danger"
                      : task.priority === "HIGH"
                        ? "warning"
                        : "primary"
                  }
                >
                  {task.priority === "CRITICAL"
                    ? t("Critical priority")
                    : task.priority === "HIGH"
                      ? t("High priority")
                      : t("Standard priority")}
                </Badge>
                <Badge tone="neutral">{t(task.status)}</Badge>
              </div>
              <h1 className="mt-3 text-[17px] font-semibold leading-relaxed tracking-tight">
                {localizeDynamic(task.title, lang)}
              </h1>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
                <Package size={13} />
                {task.quantity} × {t(task.assetType)}
              </p>
              <div className="mt-4 flex items-start gap-3 rounded-lg bg-neutral-50 p-3">
                <MapPin size={15} className="mt-0.5 shrink-0 text-primary" />
                <div className="flex-1">
                  <p className="text-[9px] uppercase tracking-wider text-neutral-400">
                    {t("Pickup")}
                  </p>
                  <p className="mt-1 text-xs font-medium">
                    {locationLabel(task.sourceLocation, lang)}
                  </p>
                </div>
                <ArrowRight size={13} className="mt-3 text-neutral-300" />
                <div className="flex-1">
                  <p className="text-[9px] uppercase tracking-wider text-neutral-400">
                    {t("Destination")}
                  </p>
                  <p className="mt-1 text-xs font-medium">
                    {locationLabel(task.targetLocation, lang)}
                  </p>
                </div>
              </div>
            </div>
            <ol className="my-5 space-y-3">
              {[
                "Dispatch received",
                "Equipment scanned out",
                "Arrival verified",
              ].map((label, index) => {
                const reached =
                  ["Created", "Assigned", "Accepted", "Completed"].indexOf(
                    task.status,
                  ) >=
                  index + 1;
                return (
                  <li
                    key={label}
                    className="flex items-center gap-2.5 text-[11px]"
                  >
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[9px] ${reached ? "bg-success-soft text-success" : "bg-neutral-100 text-neutral-400"}`}
                    >
                      {reached ? <Check size={10} /> : index + 1}
                    </span>
                    <span
                      className={
                        reached ? "text-neutral-600" : "text-neutral-400"
                      }
                    >
                      {t(label)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <button
              className={`mt-auto flex min-h-12 w-full items-center justify-center gap-2 rounded-xl p-3 text-xs font-semibold text-white disabled:opacity-50 ${task.status === "Accepted" ? "bg-success hover:bg-emerald-800" : "bg-primary hover:bg-blue-700"}`}
              disabled={busy}
              onClick={() =>
                void updateTaskStatus(
                  task.id,
                  task.status === "Accepted" ? "Completed" : "Accepted",
                  PORTER,
                )
              }
            >
              {task.status === "Accepted" ? (
                <Radio size={16} />
              ) : (
                <QrCode size={16} />
              )}
              {actionLoading
                ? t("Updating dispatch…")
                : task.status === "Accepted"
                  ? t("Confirm arrival · RFID gate")
                  : t("Accept & scan out equipment")}
            </button>
            <p className="mt-2 text-center text-[9px] text-neutral-400">
              {storyPlaying
                ? t("Guided demonstration is running")
                : t("Updates the shared hospital inventory")}
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-success-soft text-success">
              <CheckCircle2 size={28} strokeWidth={1.5} />
            </span>
            <h1 className="text-lg font-semibold">
              {t("You’re all caught up")}
            </h1>
            <p className="max-w-[260px] text-xs leading-relaxed text-muted">
              {lastDone
                ? `${t("Last verified")}: ${localizeDynamic(lastDone.title, lang)}`
                : t("New equipment transfers will appear here when assigned.")}
            </p>
            <Badge tone="success" dot>
              {t("Listening for dispatches")}
            </Badge>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-[10px] text-neutral-400">
        <span className="flex items-center gap-1.5">
          <Smartphone size={12} />
          {t("Porter workspace")}
        </span>
        {showDashboardLink && (
          <Link href="/" className="text-link">
            {t("Open overview")}
            <ArrowRight size={11} />
          </Link>
        )}
      </div>
    </div>
  );
}
