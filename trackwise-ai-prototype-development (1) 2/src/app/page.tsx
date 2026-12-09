"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  Activity,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Box,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  Download,
  HeartPulse,
  Map as MapIcon,
  Package,
  Radio,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { FacilityOverview } from "@/components/FacilityOverview";
import { StoryPanel } from "@/components/StoryPanel";
import { OccupancyStrip } from "@/components/OccupancyStrip";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  PanelHeader,
  type Tone,
} from "@/components/ui/clinical";
import { downloadCsv } from "@/lib/export";
import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";
import { readerFor } from "@/lib/readers";

const EQUIPMENT_TYPES = [
  {
    type: "Wheelchair",
    label: "Wheelchairs",
    icon: Accessibility,
    color: "#6d8be0",
  },
  {
    type: "Transport Bed",
    label: "Transport beds",
    icon: BedDouble,
    color: "#69a8a7",
  },
  {
    type: "Emergency Cart",
    label: "Crash carts",
    icon: HeartPulse,
    color: "#b1a0d9",
  },
  {
    type: "Portable Medical Equipment",
    label: "Portable equipment",
    icon: Activity,
    color: "#cfaa76",
  },
];

export default function DashboardPage() {
  const {
    summary,
    assets,
    risks,
    occupancy,
    recommendations,
    tasks,
    telemetry,
    loading,
    actionLoading,
    storyPlaying,
    lastSyncedAt,
    fetchSnapshot,
    createTaskFromRecommendation,
    updateTaskStatus,
  } = useTrackWiseStore();
  const [eventFilter, setEventFilter] = useState("all");
  const { t, lang } = useLanguage();
  if (loading && !summary)
    return (
      <div className="page-stack" aria-label={t("Loading hospital overview")}>
        <div className="skeleton h-20 w-1/2" />
        <div className="metric-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="panel h-40 p-5">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton mt-6 h-10 w-1/2" />
            </div>
          ))}
        </div>
        <div className="overview-columns">
          <div className="skeleton h-96" />
          <div className="skeleton h-96" />
        </div>
      </div>
    );
  if (!summary)
    return (
      <Panel>
        <EmptyState
          icon={Radio}
          title={t("Waiting for hospital data")}
          description={t(
            "The operational snapshot is temporarily unavailable. Reconnect to load your workspace.",
          )}
          action={
            <Button onClick={() => void fetchSnapshot()}>
              <RefreshCw size={14} />
              {t("Reconnect")}
            </Button>
          }
        />
      </Panel>
    );

  const healthyZones = risks.filter((risk) => risk.score < 40).length;
  const criticalZone = risks.find((risk) => risk.score >= 75);
  const openTasks = tasks.filter((task) => task.status !== "Completed");
  const totalBeds = occupancy.reduce(
    (total, ward) => total + ward.bedCapacity,
    0,
  );
  const occupiedBeds = occupancy.reduce(
    (total, ward) => total + ward.occupiedBeds,
    0,
  );
  const occupancyPercent = Math.round(
    (occupiedBeds / Math.max(1, totalBeds)) * 100,
  );
  const inUse = assets.filter((asset) => asset.status === "In Use").length;
  const inTransit = assets.filter(
    (asset) => asset.status === "In Transit",
  ).length;
  const readyPercent = Math.round(
    (summary.availableAssetsCount / Math.max(1, assets.length)) * 100,
  );
  const healthTone: Tone =
    summary.facilityHealth >= 75
      ? "success"
      : summary.facilityHealth >= 50
        ? "warning"
        : "danger";
  const busy = Boolean(actionLoading) || storyPlaying;
  const activeRecommendations = recommendations.filter(
    (rec) => rec.status === "Active",
  ).length;
  const events = telemetry
    .filter(
      (event) =>
        eventFilter === "all" ||
        (eventFilter === "assets"
          ? ["RFID_GATE", "QR_SCAN", "GATE_ALERT"].includes(event.channel)
          : ["AI_ENGINE", "SURGE_DETECTOR", "ADT_FEED"].includes(
              event.channel,
            )),
    )
    .slice(0, 6);

  const exportSnapshot = () =>
    downloadCsv(
      `trackwheels-overview-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        ["TrackWheels operational snapshot", new Date().toISOString()],
        ["Facility health", summary.facilityHealth],
        ["Assets ready", summary.availableAssetsCount],
        ["Total tracked assets", assets.length],
        ["Patient beds occupied", occupiedBeds],
        ["Total patient beds", totalBeds],
        ["Open tasks", openTasks.length],
        [],
        ["Zone", "Risk %", "Wheelchairs ready", "Forecast demand"],
        ...risks.map((risk) => [
          risk.location,
          risk.score,
          risk.availableCount,
          risk.expectedDemand,
        ]),
      ],
    );

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow={t("Central General Hospital · Main campus")}
        title={t("Hospital overview")}
        description={t(
          "A clear view of your equipment, your wards, and what needs attention.",
        )}
        actions={
          <>
            <Button variant="secondary" onClick={exportSnapshot}>
              <Download size={14} />
              {t("Export snapshot")}
            </Button>
            <Link href="/digital-twin" className="btn btn-primary">
              <MapIcon />
              {t("Live facility map")}
              <ArrowUpRight size={13} />
            </Link>
          </>
        }
      />

      <div className="metric-grid">
        <Panel className="metric-card">
          <div className="metric-heading">
            <span>{t("Facility health")}</span>
            <span className="metric-icon bg-success-soft text-success">
              <HeartPulse size={16} />
            </span>
          </div>
          <div className="metric-main">
            <span className="metric-number">{summary.facilityHealth}</span>
            <span className="metric-denominator">/ 100</span>
            <Badge tone={healthTone} className="ml-auto">
              {healthTone === "success"
                ? t("Stable")
                : healthTone === "warning"
                  ? t("Monitor")
                  : t("Action needed")}
            </Badge>
          </div>
          <div className="metric-footer">
            <span className="status-dot text-success" />
            <span>
              {healthyZones} {t("of")} {risks.length} {t("zones healthy")}
            </span>
          </div>
          <div className="metric-progress" aria-hidden="true">
            <span
              style={{
                width: `${summary.facilityHealth}%`,
                background: healthTone === "danger" ? "#d66b76" : "#79afa1",
              }}
            />
          </div>
        </Panel>
        <Panel className="metric-card">
          <div className="metric-heading">
            <span>{t("Equipment available")}</span>
            <span className="metric-icon">
              <Accessibility size={16} />
            </span>
          </div>
          <div className="metric-main">
            <span className="metric-number">
              {summary.availableAssetsCount}
            </span>
            <span className="metric-denominator">
              / {assets.length} {t("assets")}
            </span>
            <Badge tone="primary" className="ml-auto">
              {readyPercent}% {t("ready")}
            </Badge>
          </div>
          <div className="metric-footer">
            <span>
              {inUse} {t("in use")}
            </span>
            <span className="text-neutral-300">·</span>
            <span>
              {inTransit} {t("in transit")}
            </span>
          </div>
          <div className="metric-progress" aria-hidden="true">
            <span
              className="bg-[#7b95de]"
              style={{ width: `${readyPercent}%` }}
            />
          </div>
        </Panel>
        <Panel className="metric-card">
          <div className="metric-heading">
            <span>{t("Patient occupancy")}</span>
            <span className="metric-icon bg-[#eef6f7] text-[#5f969c]">
              <BedDouble size={16} />
            </span>
          </div>
          <div className="metric-main">
            <span className="metric-number">
              {occupancyPercent}
              <span className="text-[21px]">%</span>
            </span>
            <Badge
              tone={occupancyPercent >= 90 ? "warning" : "neutral"}
              className="ml-auto"
            >
              {occupiedBeds} / {totalBeds} {t("beds")}
            </Badge>
          </div>
          <div className="metric-footer">
            <span>
              {totalBeds - occupiedBeds} {t("patient beds unoccupied")}
            </span>
          </div>
          <div className="metric-progress" aria-hidden="true">
            <span
              className="bg-[#78aaa9]"
              style={{ width: `${occupancyPercent}%` }}
            />
          </div>
        </Panel>
        <Panel className="metric-card">
          <div className="metric-heading">
            <span>{t("Open workforce tasks")}</span>
            <span className="metric-icon bg-[#f3effb] text-[#9580bb]">
              <ClipboardList size={16} />
            </span>
          </div>
          <div className="metric-main">
            <span className="metric-number">
              {openTasks.length.toString().padStart(2, "0")}
            </span>
            <span className="metric-denominator">active</span>
            <Link
              href="/tasks"
              aria-label="View workforce tasks"
              className="ml-auto text-neutral-400 hover:text-primary"
            >
              <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="metric-footer">
            <Badge
              tone={
                openTasks.some((task) => task.priority === "CRITICAL")
                  ? "danger"
                  : "neutral"
              }
            >
              {
                openTasks.filter((task) =>
                  ["CRITICAL", "HIGH"].includes(task.priority),
                ).length
              }{" "}
              {t("high priority")}
            </Badge>
            <span>
              {tasks.filter((task) => task.status === "Completed").length}{" "}
              {t("completed")}
            </span>
          </div>
          <div className="metric-progress" aria-hidden="true">
            {["Created", "Assigned", "Accepted", "Completed"].map(
              (status, index) => (
                <span
                  key={status}
                  style={{
                    width: `${(tasks.filter((task) => task.status === status).length / Math.max(1, tasks.length)) * 100}%`,
                    background: ["#c7d2e7", "#9faee0", "#cbb798", "#90b9a7"][
                      index
                    ],
                  }}
                />
              ),
            )}
          </div>
        </Panel>
      </div>

      {criticalZone && (
        <div className="risk-notice" role="alert">
          <ShieldAlert size={23} className="shrink-0 text-danger" />
          <div className="flex-1">
            <strong>
              {locationLabel(criticalZone.location, lang)}{" "}
              {t("needs an intervention ·")} {criticalZone.score}% {t("risk")}
            </strong>
            <p>
              {criticalZone.expectedDemand} {t("wheelchairs forecast.")}{" "}
              {criticalZone.availableCount} {t("ready on the ward.")}{" "}
              {t("An equipment redistribution is recommended.")}
            </p>
          </div>
          <Link className="btn btn-secondary btn-sm" href="/recommendations">
            {t("Review action")}
            <ArrowRight size={12} />
          </Link>
        </div>
      )}

      <div className="overview-columns">
        <FacilityOverview />
        <Panel className="flex flex-col">
          <PanelHeader
            title={t("AI action center")}
            description={t("Prioritized recommendations, ready to act on")}
            icon={Sparkles}
            action={
              <Badge tone={activeRecommendations ? "primary" : "success"}>
                {activeRecommendations} {t("new")}
              </Badge>
            }
          />
          {recommendations.length ? (
            <div className="recommendation-list">
              {recommendations.slice(0, 3).map((rec) => {
                const tone: Tone =
                  rec.priority === "CRITICAL"
                    ? "danger"
                    : rec.priority === "HIGH"
                      ? "warning"
                      : "primary";
                return (
                  <article key={rec.title} className="recommendation-item">
                    <div className="recommendation-meta">
                      <Badge tone={tone} dot>
                        {rec.priority === "CRITICAL"
                          ? t("Critical")
                          : rec.priority === "HIGH"
                            ? t("High priority")
                            : t("Suggested")}
                      </Badge>
                      <span className="flex items-center gap-1">
                        <Sparkles size={10} />
                        {rec.confidence}% {t("confidence")}
                      </span>
                    </div>
                    <h3>{localizeDynamic(rec.title, lang)}</h3>
                    <p className="text-[10px] leading-relaxed text-neutral-400">
                      {rec.title.startsWith("Transfer")
                        ? t(
                            "Use spare capacity in a nearby ward to cover the forecast gap.",
                          )
                        : t(
                            "No ward can safely spare equipment. Rental is the last resort.",
                          )}
                    </p>
                    <div className="recommendation-footer">
                      <span className="recommendation-route">
                        <Package size={11} />
                        {locationLabel(rec.sourceLocation, lang)}
                        <ArrowRight size={10} />
                        {locationLabel(rec.targetLocation, lang)}
                      </span>
                      {rec.status === "Actioned" ? (
                        <Link href="/tasks" className="text-link text-success">
                          <CheckCircle2 size={12} />
                          {t("Task active")}
                        </Link>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void createTaskFromRecommendation(rec)}
                        >
                          {t("Create task")}
                          <ArrowUpRight size={11} />
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title={t("No immediate interventions")}
              description={t(
                "Equipment capacity is sufficient for the current forecast.",
              )}
            />
          )}
          <div className="panel-note mt-auto justify-between">
            <span className="flex items-center gap-1.5">
              <BrainCircuit size={12} />
              {t("Occupancy-driven recommendations")}
            </span>
            <Link href="/recommendations" className="text-link">
              {t("View all")}
              <ArrowRight size={11} />
            </Link>
          </div>
        </Panel>
      </div>

      <OccupancyStrip />

      <div className="overview-secondary">
        <Panel>
          <PanelHeader
            title={t("Fleet availability")}
            description={t("Ready equipment, by asset type")}
            icon={Box}
            action={
              <Link href="/assets" className="text-link">
                {t("View inventory")}
                <ArrowUpRight size={12} />
              </Link>
            }
          />
          <div className="panel-body">
            {EQUIPMENT_TYPES.map(({ type, label, icon: Icon, color }) => {
              const units = assets.filter((asset) => asset.type === type);
              const ready = units.filter(
                (asset) => asset.status === "Available",
              ).length;
              const using = units.filter(
                (asset) => asset.status === "In Use",
              ).length;
              return (
                <div key={type} className="fleet-row">
                  <div className="fleet-label">
                    <span className="fleet-icon">
                      <Icon size={16} />
                    </span>
                    <div>
                      <strong>{t(label)}</strong>
                      <small>
                        {using} {t("in use")} · {units.length} tracked
                      </small>
                    </div>
                    <span className="fleet-amount">
                      <strong className="font-semibold text-foreground">
                        {ready}
                      </strong>{" "}
                      available
                    </span>
                  </div>
                  <div
                    className="fleet-bar"
                    title={`${ready} of ${units.length} available`}
                  >
                    <span
                      style={{
                        width: `${(ready / Math.max(1, units.length)) * 100}%`,
                        background: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel className="flex flex-col">
          <PanelHeader
            title={t("Workforce queue")}
            description={t("The next actions keeping your hospital moving")}
            icon={ClipboardList}
            action={
              <Link href="/tasks" className="text-link">
                {t("Task board")}
                <ArrowUpRight size={12} />
              </Link>
            }
          />
          {openTasks.length ? (
            <div className="queue-list">
              {openTasks.slice(0, 3).map((task) => (
                <article key={task.id} className="queue-item">
                  <div className="flex items-center justify-between">
                    <Badge
                      tone={task.status === "Accepted" ? "warning" : "primary"}
                      dot
                    >
                      {task.status === "Accepted"
                        ? t("In transit")
                        : t(task.status)}
                    </Badge>
                    <span className="text-[9px] text-neutral-400">
                      TASK-{task.id.toString().padStart(3, "0")}
                    </span>
                  </div>
                  <h3>{localizeDynamic(task.title, lang)}</h3>
                  <div className="flex items-center justify-between gap-3">
                    <span className="queue-assignee">
                      <span className="mini-avatar">
                        {task.assignedTo
                          .split(" ")
                          .slice(0, 2)
                          .map((part) => part.charAt(0))
                          .join("")}
                      </span>
                      {task.assignedTo.split(" (")[0]}
                    </span>
                    <Button
                      variant={
                        task.status === "Accepted" ? "success" : "secondary"
                      }
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void updateTaskStatus(
                          task.id,
                          task.status === "Created"
                            ? "Assigned"
                            : task.status === "Assigned"
                              ? "Accepted"
                              : "Completed",
                        )
                      }
                    >
                      {task.status === "Created"
                        ? t("Assign")
                        : task.status === "Assigned"
                          ? t("Accept task")
                          : t("Verify arrival")}
                      <ArrowRight size={12} />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title={t("All tasks completed")}
              description={t(
                "Completed transfers are reflected in your live equipment inventory.",
              )}
            />
          )}
          <div className="panel-note mt-auto">
            <Smartphone size={12} />
            <span>
              {t("Porter actions are reflected in the next live snapshot.")}
            </span>
          </div>
        </Panel>
      </div>

      <StoryPanel />

      <Panel>
        <PanelHeader
          title={t("Recent activity")}
          description={t(
            "Equipment movement, patient flow, and AI decisions in one timeline",
          )}
          icon={Activity}
          action={
            <div className="activity-filter">
              {[
                { key: "all", label: "All events" },
                { key: "assets", label: "Equipment" },
                { key: "ai", label: "Intelligence" },
              ].map((filter) => (
                <button
                  key={filter.key}
                  aria-pressed={eventFilter === filter.key}
                  onClick={() => setEventFilter(filter.key)}
                >
                  {t(filter.label)}
                </button>
              ))}
            </div>
          }
        />
        <div className="activity-list">
          {events.length ? (
            events.map((event) => {
              const isAI = ["AI_ENGINE", "SURGE_DETECTOR"].includes(
                event.channel,
              );
              const Icon =
                event.channel === "GATE_ALERT"
                  ? ShieldAlert
                  : isAI
                    ? BrainCircuit
                    : event.channel === "ADT_FEED"
                      ? BedDouble
                      : event.channel === "MOBILE_WORKFORCE"
                        ? UserRound
                        : Radio;
              return (
                <div key={event.id} className="activity-row">
                  <span
                    className={`activity-icon ${event.severity === "critical" ? "text-danger bg-danger-soft" : event.severity === "success" ? "text-success bg-success-soft" : ""}`}
                  >
                    <Icon size={14} />
                  </span>
                  <div className="min-w-0">
                    <p>{localizeDynamic(event.message, lang)}</p>
                    <small>
                      {event.channel === "RFID_GATE" ||
                      event.channel === "QR_SCAN"
                        ? `${readerFor(event.location).readerId} → ${readerFor(event.location).gatewayId}`
                        : event.location}
                      <span className="mx-1.5 text-neutral-300">·</span>
                      {event.assetCode}
                    </small>
                  </div>
                  <time
                    className="activity-time"
                    dateTime={new Date(event.createdAt).toISOString()}
                  >
                    {new Date(event.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
              );
            })
          ) : (
            <p className="py-4 text-center text-xs text-muted">
              No events in this category yet.
            </p>
          )}
        </div>
        <div className="panel-note">
          <Radio size={11} />
          <span>{t("Simulated RFID / ADT feed")}</span>
          <span className="ml-auto">
            {lastSyncedAt
              ? `${t("Last synchronized")} ${lastSyncedAt}`
              : t(t("Synchronizing…"))}
          </span>
        </div>
      </Panel>
    </div>
  );
}
