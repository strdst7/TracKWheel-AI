"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  ArrowUpRight,
  BedDouble,
  Building2,
  Radio,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { Badge, Panel, PanelHeader, type Tone } from "@/components/ui/clinical";
import { useLanguage, locationLabel } from "@/lib/i18n";

const ZONES = [
  { name: "Ward A", specialty: "General medicine", short: "Ward A" },
  { name: "Ward B", specialty: "Acute care & telemetry", short: "Ward B" },
  {
    name: "Emergency Department",
    specialty: "Trauma & triage",
    short: "Emergency dept.",
  },
  {
    name: "Ward C",
    specialty: "Orthopedics & rehabilitation",
    short: "Ward C",
  },
];

export function FacilityOverview() {
  const { t, lang } = useLanguage();
  const { risks, occupancy, zonePredictions, assets } = useTrackWiseStore();
  const [selected, setSelected] = useState("Ward B");
  const prediction = zonePredictions.find((zone) => zone.location === selected);

  return (
    <Panel className="flex flex-col">
      <PanelHeader
        title={t("Live facility overview")}
        description={t("Equipment readiness across your clinical zones")}
        icon={Building2}
        action={<Badge tone="primary">{t("Level 2")}</Badge>}
      />
      <div className="map-canvas">
        <div className="mini-map-grid">
          {ZONES.map((zone, index) => {
            const risk = risks.find((item) => item.location === zone.name);
            const occ = occupancy.find((item) => item.location === zone.name);
            const bedCount = assets.filter(
              (asset) =>
                asset.location === zone.name &&
                asset.type === "Transport Bed" &&
                asset.status === "Available",
            ).length;
            const tone: Tone = !risk
              ? "neutral"
              : risk.score >= 75
                ? "danger"
                : risk.score >= 40
                  ? "warning"
                  : "success";
            return (
              <Fragment key={zone.name}>
                <button
                  className={`map-zone ${tone} ${selected === zone.name ? "selected" : ""}`}
                  aria-label={`Inspect ${zone.name}`}
                  aria-pressed={selected === zone.name}
                  onClick={() => setSelected(zone.name)}
                >
                  <div className="map-zone-header">
                    <span className="map-zone-name">
                      {locationLabel(zone.name, lang)}
                    </span>
                    <Badge tone={tone} dot>
                      {risk ? `${risk.score}% ${t("risk")}` : t("Syncing")}
                    </Badge>
                  </div>
                  <p className="map-zone-specialty">{t(zone.specialty)}</p>
                  <div className="map-zone-numbers">
                    <span>
                      <Accessibility size={13} />
                      <strong>{risk?.availableCount ?? "—"}</strong>
                      {t("ready")}
                    </span>
                    <span>
                      <BedDouble size={13} />
                      <strong>{bedCount}</strong>
                      {t("beds")}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[9px] text-neutral-400">
                    {occ
                      ? `${occ.occupiedBeds}/${occ.bedCapacity} ${t("patient beds occupied")}`
                      : "Awaiting occupancy feed"}
                  </p>
                </button>
                {index === 1 && (
                  <div className="map-corridor">
                    <Radio size={12} />
                    <span>{t("Connected clinical corridor")}</span>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>
      <div className="map-legend">
        <span>
          <i className="status-dot text-success" />
          {t("Healthy")}
        </span>
        <span>
          <i className="status-dot text-amber-500" />
          {t("At risk")}
        </span>
        <span>
          <i className="status-dot text-danger" />
          {t("Critical")}
        </span>
        <span className="ml-auto">
          <Radio size={11} />
          {t("7 reader locations")}
        </span>
      </div>
      <div className="map-selection mt-auto">
        <span>
          <strong className="font-medium text-foreground">
            {locationLabel(selected, lang)}
          </strong>
          <span className="mx-1.5 text-neutral-300">/</span>
          {prediction
            ? `${prediction.expectedDemand} ${t("forecast")} · ${prediction.returningCount} ${t("returning")}`
            : t("Waiting for telemetry")}
        </span>
        <Link
          href={`/digital-twin?zone=${encodeURIComponent(selected)}`}
          className="text-link"
        >
          {t("Open digital twin")}
          <ArrowUpRight size={12} />
        </Link>
      </div>
    </Panel>
  );
}
