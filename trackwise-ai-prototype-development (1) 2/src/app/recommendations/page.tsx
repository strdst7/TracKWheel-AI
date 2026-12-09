"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  FlaskConical,
  Info,
  MapPin,
  Play,
  Sparkles,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import {
  HOSPITAL_ZONES,
  type HospitalZone,
  type ZonePredictionResult,
} from "@/lib/ai-engine";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  PageHeading,
  Panel,
  PanelHeader,
  type Tone,
} from "@/components/ui/clinical";
import { RiskGauge } from "@/components/RiskGauge";
import { DemandForecastChart } from "@/components/DemandForecastChart";
import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";

interface PredictionResponse extends ZonePredictionResult {
  model: string;
  recommendedAction: {
    title: string;
    priority: string;
    confidence: number;
    donorZone: HospitalZone;
    quantity: number;
  };
}

export default function RecommendationsPage() {
  const {
    recommendations,
    zonePredictions,
    createTaskFromRecommendation,
    createCustomTask,
    actionLoading,
    storyPlaying,
  } = useTrackWiseStore();
  const { t, lang } = useLanguage();
  const [selectedZone, setSelectedZone] = useState<HospitalZone>("Ward B");
  const [showSimulator, setShowSimulator] = useState(false);
  const [location, setLocation] = useState<HospitalZone>("Ward B");
  const [available, setAvailable] = useState(8);
  const [baseline, setBaseline] = useState(7);
  const [surge, setSurge] = useState(2.15);
  const [predicting, setPredicting] = useState(false);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [error, setError] = useState("");
  const prediction = zonePredictions.find(
    (zone) => zone.location === selectedZone,
  );
  const busy = Boolean(actionLoading) || storyPlaying;
  const totalGap = zonePredictions.reduce(
    (total, zone) => total + zone.predictedShortage,
    0,
  );
  const averageConfidence = recommendations.length
    ? Math.round(
        recommendations.reduce((total, rec) => total + rec.confidence, 0) /
          recommendations.length,
      )
    : 0;

  const runPrediction = async (event: FormEvent) => {
    event.preventDefault();
    setPredicting(true);
    setError("");
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location,
          assetType: "Wheelchair",
          availableCount: available,
          inUseCount: 3,
          baselineDemand: baseline,
          admissionSurgeMultiplier: surge,
          shiftWindow: "Morning Rounds",
        }),
      });
      if (!response.ok)
        throw new Error(
          "The prediction could not be completed. Please try again.",
        );
      setResult(await response.json());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Prediction unavailable. Please try again.",
      );
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow={t("Predictive intelligence")}
        title={t("AI recommendations")}
        description={t(
          "Anticipate equipment shortages, understand the drivers, and coordinate a response.",
        )}
        actions={
          <Button onClick={() => setShowSimulator(true)}>
            <FlaskConical size={14} />
            {t("Run a scenario")}
          </Button>
        }
      />
      <div className="metric-grid">
        {[
          {
            label: "Open recommendations",
            value: recommendations.filter((rec) => rec.status === "Active")
              .length,
            hint: "Ready for workforce dispatch",
            Icon: Sparkles,
          },
          {
            label: "Highest zone risk",
            value: `${Math.max(0, ...zonePredictions.map((zone) => zone.score))}%`,
            hint: "Across all monitored clinical zones",
            Icon: BrainCircuit,
          },
          {
            label: "Recommendation confidence",
            value: recommendations.length ? `${averageConfidence}%` : "—",
            hint: "Prototype heuristic · not validated accuracy",
            Icon: BarChart3,
          },
          {
            label: "Forecast equipment gap",
            value: totalGap,
            hint: "After accounting for returning wheelchairs",
            Icon: MapPin,
          },
        ].map(({ label, value, hint, Icon }) => (
          <Panel className="metric-card" key={label}>
            <div className="metric-heading">
              <span>{t(label)}</span>
              <span className="metric-icon">
                <Icon size={16} />
              </span>
            </div>
            <div className="metric-main">
              <span className="metric-number">{value}</span>
            </div>
            <p className="metric-footer">{t(hint)}</p>
          </Panel>
        ))}
      </div>

      <Panel>
        <PanelHeader
          title={t("Recommended interventions")}
          description={t(
            "Redistribute existing capacity before considering additional equipment.",
          )}
          icon={Sparkles}
          action={
            <Badge tone="primary">
              {recommendations.length} {t("recommendations")}
            </Badge>
          }
        />
        <div className="grid grid-cols-1 gap-4 px-5 pb-5 lg:grid-cols-2">
          {recommendations.map((rec) => {
            const tone: Tone =
              rec.priority === "CRITICAL"
                ? "danger"
                : rec.priority === "HIGH"
                  ? "warning"
                  : "primary";
            return (
              <article
                key={rec.title}
                className={`rounded-xl border p-4 ${rec.priority === "CRITICAL" ? "border-red-200 bg-danger-soft/30" : "border-border bg-neutral-50/40"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={tone} dot>
                    {rec.priority === "CRITICAL"
                      ? t("Critical priority")
                      : rec.priority === "HIGH"
                        ? t("High priority")
                        : t("Recommended")}
                  </Badge>
                  <span className="flex items-center gap-1 text-[10px] text-neutral-400">
                    <Sparkles size={11} />
                    {rec.confidence}% {t("confidence")}
                  </span>
                </div>
                <h3 className="mt-3 text-[14px] font-medium leading-relaxed">
                  {localizeDynamic(rec.title, lang)}
                </h3>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  {localizeDynamic(rec.description, lang)}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                    <MapPin size={11} />
                    {locationLabel(rec.sourceLocation, lang)}
                    <ArrowRight size={10} />
                    {locationLabel(rec.targetLocation, lang)}
                  </span>
                  {rec.status === "Actioned" ? (
                    <Link
                      href="/tasks"
                      className="btn btn-secondary btn-sm text-success"
                    >
                      <CheckCircle2 size={12} />
                      {t("Task dispatched")}
                      <ArrowUpRight size={11} />
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void createTaskFromRecommendation(rec)}
                    >
                      {t("Create workforce task")}
                      <ArrowRight size={12} />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {!recommendations.length && (
          <EmptyState
            icon={CheckCircle2}
            title={t("No immediate intervention needed")}
            description={t(
              "The current equipment capacity meets the projected demand.",
            )}
          />
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title={t("Forecast & explainability")}
          description={t(
            "Inspect the next six hours and the factors behind each zone’s risk.",
          )}
          icon={BrainCircuit}
          action={
            <select
              aria-label={t("Inspect zone forecast")}
              value={selectedZone}
              onChange={(event) =>
                setSelectedZone(event.target.value as HospitalZone)
              }
              className="border border-border bg-white px-3 text-[11px]"
            >
              {HOSPITAL_ZONES.map((zone) => (
                <option key={zone}>{locationLabel(zone, lang)}</option>
              ))}
            </select>
          }
        />
        {prediction ? (
          <div className="grid grid-cols-1 gap-6 px-5 pb-5 lg:grid-cols-2">
            <div>
              <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-neutral-50/50 px-5 py-4">
                <div>
                  <p className="text-xs font-medium">
                    {locationLabel(selectedZone, lang)}
                  </p>
                  <p className="mt-1 text-[10px] text-muted">
                    {t("Wheelchair readiness · Current forecast")}
                  </p>
                  <div className="mt-3 flex gap-5">
                    <div>
                      <p className="text-[9px] text-neutral-400">
                        {t("Available")}
                      </p>
                      <strong className="text-xl font-semibold tabular-nums">
                        {prediction.availableCount}
                      </strong>
                    </div>
                    <div>
                      <p className="text-[9px] text-neutral-400">
                        {t("Returning")}
                      </p>
                      <strong className="text-xl font-semibold tabular-nums">
                        {prediction.returningCount}
                      </strong>
                    </div>
                    <div>
                      <p className="text-[9px] text-neutral-400">
                        {t("Needed")}
                      </p>
                      <strong className="text-xl font-semibold tabular-nums text-primary">
                        {prediction.expectedDemand}
                      </strong>
                    </div>
                  </div>
                </div>
                <RiskGauge score={prediction.score} size="sm" />
              </div>
              <DemandForecastChart prediction={prediction} />
            </div>
            <div>
              <h3 className="text-xs font-semibold">
                {t("What is driving this score?")}
              </h3>
              <p className="mt-1 text-[10px] text-muted">
                {t("Feature contributions to a base score of 12 points.")}
              </p>
              <div className="mt-3">
                {prediction.attributions.map((attr) => (
                  <div
                    key={attr.feature}
                    className="flex items-start justify-between gap-3 border-b border-border py-3 last:border-b-0"
                  >
                    <div>
                      <p className="text-[11px] font-medium">
                        {t(attr.feature)}
                      </p>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted">
                        {localizeDynamic(attr.detail, lang)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        attr.impactPoints > 0
                          ? "warning"
                          : attr.impactPoints < 0
                            ? "success"
                            : "neutral"
                      }
                      className="shrink-0"
                    >
                      {attr.impactPoints > 0 ? "+" : ""}
                      {attr.impactPoints} {t("pts")}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="px-5 pb-5">
            <div className="skeleton h-52" />
          </div>
        )}
        <div className="panel-note">
          <Info size={13} className="shrink-0" />
          <span>
            {t(
              "Prototype model: hand-calibrated, XGBoost-style rules with occupancy-based forecasting. Scores and confidence are not clinically validated.",
            )}
          </span>
        </div>
      </Panel>

      <Dialog
        open={showSimulator}
        onClose={() => setShowSimulator(false)}
        title={t("Forecast scenario lab")}
        description={t(
          "Explore a hypothetical demand change without editing the live occupancy feed.",
        )}
      >
        <form onSubmit={runPrediction} className="space-y-5">
          <label className="block text-xs font-medium">
            Clinical zone
            <select
              value={location}
              onChange={(event) =>
                setLocation(event.target.value as HospitalZone)
              }
              className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
            >
              {HOSPITAL_ZONES.map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {[
              {
                label: "Available wheelchairs",
                value: available,
                display: available,
                min: 1,
                max: 18,
                step: 1,
                setter: setAvailable,
              },
              {
                label: "Baseline demand",
                value: baseline,
                display: baseline,
                min: 3,
                max: 14,
                step: 1,
                setter: setBaseline,
              },
              {
                label: "Admission multiplier",
                value: surge,
                display: `${surge.toFixed(2)}×`,
                min: 0.8,
                max: 2.6,
                step: 0.05,
                setter: setSurge,
              },
            ].map((input) => (
              <label
                key={t(input.label)}
                className="block text-[11px] text-neutral-600"
              >
                <span className="flex justify-between gap-2">
                  {input.label}
                  <strong className="font-semibold text-foreground">
                    {input.display}
                  </strong>
                </span>
                <input
                  type="range"
                  min={input.min}
                  max={input.max}
                  step={input.step}
                  value={input.value}
                  onChange={(event) => input.setter(Number(event.target.value))}
                  className="mt-3 w-full"
                />
              </label>
            ))}
          </div>
          <p className="text-[10px] text-muted">
            {t("Assumes 3 returning wheelchairs and a donor surplus of 4.")}
          </p>
          <Button type="submit" disabled={predicting} className="w-full">
            <Play size={14} />
            {predicting ? t("Calculating forecast…") : t("Run forecast")}
          </Button>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft p-3 text-xs text-danger"
            >
              {error}
            </p>
          )}
        </form>
        {result && (
          <div className="mt-6 rounded-xl border border-border bg-neutral-50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <Badge tone="primary">{t("Simulation result")}</Badge>
                <h3 className="mt-2 text-sm font-medium">
                  {locationLabel(result.location, lang)} · {t("Wheelchairs")}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  {result.expectedDemand} {t("needed")} ·{" "}
                  {result.predictedShortage} {t("short")}
                </p>
              </div>
              <RiskGauge score={result.score} size="sm" />
            </div>
            <div className="mt-4 border-t border-border pt-4">
              <p className="text-xs font-medium leading-relaxed">
                {localizeDynamic(result.recommendedAction.title, lang)}
              </p>
              {result.recommendedAction.quantity > 0 && (
                <Button
                  size="sm"
                  className="mt-3 w-full"
                  disabled={busy}
                  onClick={async () => {
                    await createCustomTask({
                      title: result.recommendedAction.title,
                      assignedTo: "Marcus Vance (Mobility Lead)",
                      priority: result.recommendedAction.priority,
                      sourceLocation: result.recommendedAction.donorZone,
                      targetLocation: result.location,
                      assetType: result.assetType,
                      quantity: result.recommendedAction.quantity,
                    });
                    setShowSimulator(false);
                  }}
                >
                  {t("Create a real workforce task")}
                  <ArrowRight size={12} />
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
