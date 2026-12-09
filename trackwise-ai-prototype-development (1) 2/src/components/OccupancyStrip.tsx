"use client";

import { BedDouble, Radio } from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import type { HospitalZone } from "@/lib/ai-engine";
import { Badge, Panel, PanelHeader } from "@/components/ui/clinical";
import { useLanguage, locationLabel } from "@/lib/i18n";

export function OccupancyStrip() {
  const { t, lang } = useLanguage();
  const { occupancy, adjustOccupancy5G, actionLoading, storyPlaying } =
    useTrackWiseStore();
  if (!occupancy.length) return null;

  return (
    <Panel>
      <PanelHeader
        title={t("Patient occupancy")}
        description={t("Patient flow informs where equipment is needed next.")}
        icon={BedDouble}
        action={
          <Badge tone="neutral">
            <Radio size={10} />
            {t("Demo ADT feed")}
          </Badge>
        }
      />
      <div className="occupancy-grid">
        {occupancy.map((zone) => {
          const percent = Math.round(
            (zone.occupiedBeds / Math.max(1, zone.bedCapacity)) * 100,
          );
          const filled = Math.round((percent / 100) * 16);
          const color = zone.surge
            ? "#d85c68"
            : percent >= 85
              ? "#dea03f"
              : "#7b95de";
          return (
            <div
              key={zone.id}
              className={`occupancy-block ${zone.surge ? "surge" : ""}`}
            >
              <div className="occupancy-name">
                <span>{locationLabel(zone.location, lang)}</span>
                {zone.surge ? (
                  <Badge tone="danger" dot>
                    {t("Surge")}
                  </Badge>
                ) : (
                  <span className="text-[9px] font-normal text-neutral-400">
                    {percent}% {t("full")}
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="occupancy-number">{zone.occupiedBeds}</span>
                <span className="text-[11px] text-neutral-400">
                  / {zone.bedCapacity} {t("beds")}
                </span>
                <BedDouble
                  size={15}
                  className="ml-auto self-center text-neutral-300"
                />
              </div>
              <div
                className="occupancy-progress"
                role="meter"
                aria-label={`${locationLabel(zone.location, lang)} ${t("occupancy")}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                {Array.from({ length: 16 }, (_, i) => (
                  <span
                    key={i}
                    style={i < filled ? { background: color } : undefined}
                  />
                ))}
              </div>
              <div className="occupancy-stats">
                <span>
                  <strong className="font-medium text-foreground">
                    {zone.pendingAdmissions}
                  </strong>{" "}
                  {t("admits")}
                </span>
                <span>
                  <strong className="font-medium text-foreground">
                    {zone.expectedDischarges}
                  </strong>{" "}
                  {t("discharges")}
                </span>
                <Badge tone="primary">
                  {zone.derivedDemand} {t("chairs")}
                </Badge>
              </div>
              <div className="occupancy-controls">
                <span>{t("Simulate admissions")}</span>
                <div className="flex">
                  <button
                    disabled={
                      Boolean(actionLoading) ||
                      storyPlaying ||
                      zone.pendingAdmissions === 0
                    }
                    aria-label={`${t("Remove 3 pending admissions")} ${locationLabel(zone.location, lang)}`}
                    title={t("Remove 3 pending admissions")}
                    onClick={() =>
                      void adjustOccupancy5G(zone.location as HospitalZone, {
                        pendingAdmissionsDelta: -3,
                      })
                    }
                  >
                    −3
                  </button>
                  <button
                    disabled={Boolean(actionLoading) || storyPlaying}
                    aria-label={`${t("Add 3 pending admissions")} ${locationLabel(zone.location, lang)}`}
                    title={t("Add 3 pending admissions")}
                    onClick={() =>
                      void adjustOccupancy5G(zone.location as HospitalZone, {
                        pendingAdmissionsDelta: 3,
                      })
                    }
                  >
                    +3
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
