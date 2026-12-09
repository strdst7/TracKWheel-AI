"use client";

import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { ChevronDown, Leaf, Play, ShieldCheck, Smartphone } from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { Badge, Button } from "@/components/ui/clinical";
import { useLanguage } from "@/lib/i18n";

const STAGES = [
  "baseline",
  "surge_detected",
  "task_created",
  "task_accepted",
  "mitigated",
];

export function StoryPanel() {
  const { t, lang } = useLanguage();
  const {
    summary,
    zonePredictions,
    tasks,
    occupancy,
    storyPlaying,
    actionLoading,
    playStory,
  } = useTrackWiseStore();
  const openPanel = useWorkspaceStore((state) => state.openPanel);
  const [expanded, setExpanded] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(
      (process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(
        /\/$/,
        "",
      ),
    );
  }, []);
  const wardB = zonePredictions.find((zone) => zone.location === "Ward B");
  const occupied = occupancy.find((zone) => zone.location === "Ward B");
  const stage = summary?.demoStage ?? "baseline";
  const activeIndex = STAGES.indexOf(stage);
  const completedQuantity = tasks
    .filter(
      (task) => task.status === "Completed" && task.assetType === "Wheelchair",
    )
    .reduce((total, task) => total + task.quantity, 0);
  const showDetails = expanded || storyPlaying;
  const steps = [
    {
      title: "Observe patient flow",
      text:
        lang === "ms"
          ? `${occupied?.occupiedBeds ?? "—"}/${occupied?.bedCapacity ?? "—"} ${t("beds occupied.")} ${occupied?.pendingAdmissions ?? "—"} ${t("admissions pending in Ward B.")}`
          : `${occupied?.occupiedBeds ?? "—"}/${occupied?.bedCapacity ?? "—"} beds occupied. ${occupied?.pendingAdmissions ?? "—"} admissions pending in Ward B.`,
    },
    {
      title: "Predict the shortage",
      text: wardB
        ? lang === "ms"
          ? `${wardB.expectedDemand} ${t("needed −")} (${wardB.availableCount} ${t("ready")} + ${wardB.returningCount} ${t("returning")}) = ${wardB.predictedShortage} ${t("short")}. ${t("risk")}: ${wardB.score}%.`
          : `${wardB.expectedDemand} needed − (${wardB.availableCount} ready + ${wardB.returningCount} returning) = ${wardB.predictedShortage} short. Risk: ${wardB.score}%.`
        : "Occupancy and ready equipment drive the forecast.",
    },
    {
      title: "Redistribute equipment",
      text: "In the guided surge: transfer 4 wheelchairs from Ward C, preserving its local safety buffer.",
    },
    {
      title: "Coordinate the porter",
      text: "Accept the task, scan equipment out, and verify its arrival at Ward B.",
    },
    {
      title: "Prevent the shortage",
      text:
        stage === "mitigated"
          ? "12 ready + 3 returning cover demand of 15. Ward B risk is now 11%."
          : "The demo moves risk from 91% to 11% using equipment already on site.",
    },
  ];

  return (
    <section
      className="prevention-card"
      aria-label="Guided shortage-prevention demonstration"
    >
      <div className="prevention-heading">
        <div className="prevention-symbol">
          <ShieldCheck size={23} strokeWidth={1.6} />
        </div>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h2>{t("Predict. Redistribute. Prevent.")}</h2>
            <Badge tone="primary">{t("Interactive demo")}</Badge>
          </div>
          <p>
            {t(
              "See how four existing wheelchairs can prevent a Ward B shortage.",
            )}
          </p>
        </div>
        <div className="prevention-actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={showDetails}
            aria-controls="shortage-workflow"
          >
            {showDetails ? t("Less detail") : t("See workflow")}
            <ChevronDown
              size={13}
              className={showDetails ? "rotate-180" : ""}
            />
          </Button>
          <Button
            size="sm"
            disabled={Boolean(actionLoading) || storyPlaying || !summary}
            onClick={() => void playStory()}
          >
            <Play size={12} />
            {storyPlaying ? t("Demo running…") : t("Play 35s demo")}
          </Button>
        </div>
      </div>
      {showDetails && (
        <div id="shortage-workflow">
          <div className="story-grid">
            {steps.map((step, index) => (
              <article
                key={step.title}
                className={`story-step-card ${activeIndex === index ? "active" : ""}`}
              >
                <span className="story-step-number">0{index + 1}</span>
                <h3>{t(step.title)}</h3>
                <p>{t(step.text)}</p>
                {index === 3 && (
                  <button
                    onClick={() => openPanel("porter")}
                    className="text-link mt-2"
                  >
                    <Smartphone size={12} />
                    {t("Open porter phone")}
                  </button>
                )}
              </article>
            ))}
          </div>
          <div className="mx-5 mb-4 flex items-center gap-3 rounded-lg border border-border bg-white p-3">
            {origin && (
              <div className="shrink-0 rounded border border-border bg-white p-1.5">
                <QRCode value={`${origin}/mobile`} size={48} />
              </div>
            )}
            <div>
              <p className="text-[11px] font-medium text-foreground">
                {t("Take the workflow to a second screen")}
              </p>
              <p className="mt-1 text-[10px] text-muted">
                {t(
                  "Scan on a phone if this deployment is accessible. The in-app porter workspace always works on the same screen.",
                )}
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="sustainability-ledger">
        <span className="flex items-center gap-1.5 text-success">
          <Leaf size={12} />
          <strong>{t("Redistribute, don’t replace.")}</strong>
        </span>
        <span>
          <strong>{completedQuantity}</strong> {t("wheelchairs redeployed")}
        </span>
        <span title="Illustrative estimate only, using $1,500 per wheelchair">
          <strong>${(completedQuantity * 1500).toLocaleString()}</strong>{" "}
          {t("illustrative purchase cost avoided")}
        </span>
        <span className="ml-auto text-[9px]">
          {t("Demo estimate · $1,500 / chair")}
        </span>
      </div>
    </section>
  );
}
