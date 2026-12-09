"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowRightLeft,
  Boxes,
  CheckCircle2,
  MapPin,
  Radio,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { HOSPITAL_ZONES, type HospitalZone } from "@/lib/ai-engine";
import {
  READER_NETWORK,
  READER_SITES,
  type AssetLocation,
} from "@/lib/readers";
import { RiskGauge, getStatusColor } from "@/components/RiskGauge";
import { Badge, PageHeading } from "@/components/ui/clinical";
import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";

const ZONE_COORDS: Record<
  HospitalZone,
  {
    x: number;
    y: number;
    w: number;
    h: number;
    wingCode: string;
    subtitle: string;
    gateLabel: string;
  }
> = {
  "Ward A": {
    x: 40,
    y: 40,
    w: 330,
    h: 200,
    wingCode: "NORTH-WEST WING",
    subtitle: "General Medicine & Post-Op",
    gateLabel: "RFID-GATE-A1",
  },
  "Ward B": {
    x: 430,
    y: 40,
    w: 330,
    h: 200,
    wingCode: "NORTH-EAST WING",
    subtitle: "Acute Care & Telemetry",
    gateLabel: "RFID-GATE-B1",
  },
  "Emergency Department": {
    x: 40,
    y: 310,
    w: 330,
    h: 200,
    wingCode: "SOUTH-WEST WING",
    subtitle: "Trauma & Triage Intake",
    gateLabel: "RFID-GATE-ED",
  },
  "Ward C": {
    x: 430,
    y: 310,
    w: 330,
    h: 200,
    wingCode: "SOUTH-EAST WING",
    subtitle: "Orthopedics & Mobility Rehab",
    gateLabel: "RFID-GATE-C1",
  },
};

export default function DigitalTwinPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <DigitalTwinWorkspace />
    </Suspense>
  );
}

function DigitalTwinWorkspace() {
  const searchParams = useSearchParams();
  const {
    risks,
    assets,
    recommendations,
    tasks,
    occupancy,
    telemetry,
    moveAsset5G,
    createTaskFromRecommendation,
    actionLoading,
  } = useTrackWiseStore();
  const { t, lang } = useLanguage();

  const offWardAssets = assets.filter((a) =>
    (READER_SITES as string[]).includes(a.location),
  );
  const lastReadAt = (location: string) =>
    telemetry.find((t) => t.location === location)?.createdAt ?? null;

  const [selectedZone, setSelectedZone] = useState<HospitalZone>("Ward B");
  const requestedZone = searchParams.get("zone");
  useEffect(() => {
    if (
      requestedZone &&
      HOSPITAL_ZONES.includes(requestedZone as HospitalZone)
    ) {
      setSelectedZone(requestedZone as HospitalZone);
    }
  }, [requestedZone]);

  const getZoneRisk = (zone: HospitalZone) =>
    risks.find((r) => r.location === zone);

  const activeZoneRisk = getZoneRisk(selectedZone);
  const activeZoneAssets = assets.filter((a) => a.location === selectedZone);
  const activeZoneRecs = recommendations.filter(
    (r) =>
      r.targetLocation === selectedZone || r.sourceLocation === selectedZone,
  );

  // Check if there is an active or recommended transfer from Ward C -> Ward B
  const activeCBTask = tasks.find(
    (t) =>
      t.sourceLocation === "Ward C" &&
      t.targetLocation === "Ward B" &&
      t.status !== "Completed",
  );
  const wardBRisk = getZoneRisk("Ward B");
  const showCBCorridorFlow =
    Boolean(activeCBTask) || (wardBRisk?.score ?? 12) >= 75;

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow={t("Live spatial intelligence")}
        title={t("Live facility map")}
        description={t(
          "A connected view of your wards, equipment, and movement across the hospital.",
        )}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="success" dot>{t("Healthy")}</Badge>
            <Badge tone="warning" dot>{t("At risk")}</Badge>
            <Badge tone="danger" dot>{t("Critical")}</Badge>
          </div>
        }
      />

      {offWardAssets.length > 0 && (
        <div className="panel flex flex-wrap items-center gap-3 px-5 py-3">
          <ShieldAlert size={17} className="text-warning" />
          <span className="text-xs text-muted">
            {offWardAssets.length} {t("assets detected outside clinical wards")}
          </span>
          {offWardAssets.map((asset) => (
            <Link
              href={`/assets?q=${encodeURIComponent(asset.code)}`}
              key={asset.id}
              className="text-link"
            >
              <Badge
                tone={asset.status === "Security Hold" ? "danger" : "warning"}
              >
                {asset.code} · {locationLabel(asset.location, lang)}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      {/* Main Twin Grid: Floorplan SVG (7 cols) + Zone Inspector (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Interactive Hospital Architectural SVG Map */}
        <div className="xl:col-span-7 panel p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              {t("Level 2 · Clinical floor")}
            </span>
            <span className="text-xs font-mono text-primary bg-blue-50 px-2.5 py-0.5 rounded-md font-semibold">
              {t("7 reader locations")}
            </span>
          </div>

          <div className="relative w-full overflow-hidden facility-map-canvas rounded-xl bg-[#0f1e33] border border-[#1e3350] p-2">
            <svg
              viewBox="0 0 800 550"
              className="w-full h-auto select-none"
              role="group"
              aria-label={t("Interactive hospital facility zones")}
            >
              {/* Subtle Architectural Blueprint Grid */}
              <defs>
                <pattern
                  id="blueprint-grid"
                  width="25"
                  height="25"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 25 0 L 0 0 0 25"
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="800" height="550" fill="url(#blueprint-grid)" />

              {/* Central Hospital Transit Corridors */}
              <rect
                x="40"
                y="252"
                width="720"
                height="46"
                rx="8"
                fill="#16283f"
                stroke="#25405f"
                strokeWidth="1.5"
              />
              <rect
                x="382"
                y="40"
                width="36"
                height="470"
                rx="8"
                fill="#16283f"
                stroke="#25405f"
                strokeWidth="1.5"
              />

              <text
                x="210"
                y="279"
                fill="#8ea3bf"
                fontSize="10"
                fontWeight="600"
                textAnchor="middle"
                letterSpacing="1.5"
              >
                {t("WEST CLINICAL CORRIDOR • 5G MESH")}
              </text>
              <text
                x="595"
                y="279"
                fill="#8ea3bf"
                fontSize="10"
                fontWeight="600"
                textAnchor="middle"
                letterSpacing="1.5"
              >
                {t("EAST MOBILITY CORRIDOR C↔B")}
              </text>

              {/* Central RFID Core Node */}
              <circle
                cx="400"
                cy="275"
                r="22"
                fill="#0b1829"
                stroke="#7c9cf5"
                strokeWidth="2.5"
              />
              <text
                x="400"
                y="272"
                fill="#f1f5fb"
                fontSize="7.5"
                fontWeight="700"
                textAnchor="middle"
              >
                {t("LIFT L2")}
              </text>
              <text
                x="400"
                y="282"
                fill="#9db7e6"
                fontSize="6.5"
                fontWeight="600"
                textAnchor="middle"
              >
                UHF+5G
              </text>

              {/* ED Ambulance Bay reader (controlled exit) */}
              <g>
                <rect
                  x="4"
                  y="400"
                  width="30"
                  height="60"
                  rx="6"
                  fill="#16283f"
                  stroke={
                    offWardAssets.some((a) => a.location === "ED Ambulance Bay")
                      ? "#DC2626"
                      : "#F59E0B"
                  }
                  strokeWidth="2"
                />
                <text
                  x="19"
                  y="433"
                  fill="#f1c97a"
                  fontSize="7"
                  fontWeight="700"
                  textAnchor="middle"
                  transform="rotate(-90 19 433)"
                >
                  {t("AMB BAY")}
                </text>
              </g>

              {/* Main Gate reader (controlled exit) */}
              <g>
                <rect
                  x="330"
                  y="518"
                  width="140"
                  height="26"
                  rx="6"
                  fill="#16283f"
                  stroke={
                    offWardAssets.some((a) => a.location === "Main Gate")
                      ? "#DC2626"
                      : "#F59E0B"
                  }
                  strokeWidth="2"
                />
                <text
                  x="400"
                  y="535"
                  fill="#f1c97a"
                  fontSize="8.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {t("MAIN GATE · UHF + 5G")}
                </text>
                {offWardAssets.filter((a) => a.location === "Main Gate")
                  .length > 0 && (
                  <text
                    x="400"
                    y="512"
                    fill="#ff9aa5"
                    fontSize="8.5"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    ⚠{" "}
                    {
                      offWardAssets.filter((a) => a.location === "Main Gate")
                        .length
                    }{" "}
                    {t("ASSET(S) ON SECURITY HOLD")}
                  </text>
                )}
              </g>

              {/* Render All 4 Clinical Zones */}
              {HOSPITAL_ZONES.map((zoneName) => {
                const cfg = ZONE_COORDS[zoneName];
                const zRisk = getZoneRisk(zoneName);
                const score = zRisk?.score ?? 12;
                const colorHex =
                  score >= 75 ? "#DC2626" : score >= 40 ? "#F59E0B" : "#22C55E";
                const fillTint =
                  score >= 75
                    ? "rgba(220, 38, 38, 0.22)"
                    : score >= 40
                      ? "rgba(245, 158, 11, 0.16)"
                      : "rgba(34, 197, 94, 0.10)";

                const zoneAssets = assets.filter(
                  (a) => a.location === zoneName,
                );
                const availWC = zoneAssets.filter(
                  (a) => a.type === "Wheelchair" && a.status === "Available",
                ).length;
                const inTransitWC = zoneAssets.filter(
                  (a) => a.status === "In Transit",
                ).length;
                const occ = occupancy.find((o) => o.location === zoneName);
                const isSelected = selectedZone === zoneName;

                return (
                  <g
                    key={zoneName}
                    onClick={() => setSelectedZone(zoneName)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedZone(zoneName);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${t("Inspect")} ${locationLabel(zoneName, lang)}, ${score}% ${t("risk")}`}
                    aria-pressed={isSelected}
                    className="cursor-pointer transition-opacity hover:opacity-95"
                  >
                    {/* Zone Outer Room */}
                    <rect
                      x={cfg.x}
                      y={cfg.y}
                      width={cfg.w}
                      height={cfg.h}
                      rx="14"
                      fill={fillTint}
                      stroke={isSelected ? "#c3d1ff" : colorHex}
                      strokeWidth={isSelected ? "3.5" : "2"}
                    />

                    {/* Status Header Bar */}
                    <rect
                      x={cfg.x + 12}
                      y={cfg.y + 12}
                      width={cfg.w - 24}
                      height={36}
                      rx="8"
                      fill="#0b1829"
                    />

                    {/* Status Dot */}
                    <circle
                      cx={cfg.x + 28}
                      cy={cfg.y + 30}
                      r="6"
                      fill={colorHex}
                    />

                    {/* Zone Title */}
                    <text
                      x={cfg.x + 42}
                      y={cfg.y + 34}
                      fill="#f1f5fb"
                      fontSize="14"
                      fontWeight="700"
                    >
                      {locationLabel(zoneName, lang)}
                    </text>

                    {/* Risk Score Pill */}
                    <rect
                      x={cfg.x + cfg.w - 100}
                      y={cfg.y + 18}
                      width="82"
                      height="24"
                      rx="6"
                      fill={colorHex}
                    />
                    <text
                      x={cfg.x + cfg.w - 59}
                      y={cfg.y + 34}
                      fill={score >= 75 ? "#FFFFFF" : "#0b1829"}
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {t("RISK")} {score}%
                    </text>

                    {/* Subtitle & RFID Portal Tag */}
                    <text
                      x={cfg.x + 16}
                      y={cfg.y + 68}
                      fill="#a9bbd3"
                      fontSize="11"
                      fontWeight="500"
                    >
                      {t(cfg.subtitle)}
                    </text>
                    <text
                      x={cfg.x + cfg.w - 16}
                      y={cfg.y + 68}
                      fill="#8fb0ea"
                      fontSize="10"
                      fontWeight="600"
                      textAnchor="end"
                    >
                      {cfg.gateLabel}
                    </text>

                    {/* Metric Boxes inside Zone */}
                    <rect
                      x={cfg.x + 16}
                      y={cfg.y + 84}
                      width="94"
                      height="56"
                      rx="8"
                      fill="#0b1829"
                      stroke="#25405f"
                    />
                    <text
                      x={cfg.x + 26}
                      y={cfg.y + 102}
                      fill="#8ea3bf"
                      fontSize="10"
                    >
                      {t("Wheelchairs")}
                    </text>
                    <text
                      x={cfg.x + 26}
                      y={cfg.y + 126}
                      fill="#f1f5fb"
                      fontSize="18"
                      fontWeight="700"
                    >
                      {availWC} {t("Avail")}
                    </text>

                    <rect
                      x={cfg.x + 118}
                      y={cfg.y + 84}
                      width="94"
                      height="56"
                      rx="8"
                      fill="#0b1829"
                      stroke="#25405f"
                    />
                    <text
                      x={cfg.x + 128}
                      y={cfg.y + 102}
                      fill="#8ea3bf"
                      fontSize="10"
                    >
                      {t("AI Demand")}
                    </text>
                    <text
                      x={cfg.x + 128}
                      y={cfg.y + 126}
                      fill={score >= 75 ? "#ff9aa5" : "#f1f5fb"}
                      fontSize="18"
                      fontWeight="700"
                    >
                      {zRisk?.expectedDemand ?? 6} {t("Req")}
                    </text>

                    <rect
                      x={cfg.x + 220}
                      y={cfg.y + 84}
                      width="94"
                      height="56"
                      rx="8"
                      fill="#0b1829"
                      stroke="#25405f"
                    />
                    <text
                      x={cfg.x + 230}
                      y={cfg.y + 102}
                      fill="#8ea3bf"
                      fontSize="10"
                    >
                      {t("Beds · Admits")}
                    </text>
                    <text
                      x={cfg.x + 230}
                      y={cfg.y + 126}
                      fill={occ?.surge ? "#ff9aa5" : "#f1f5fb"}
                      fontSize="18"
                      fontWeight="700"
                    >
                      {occ
                        ? `${occ.occupiedBeds}/${occ.bedCapacity} · ${occ.pendingAdmissions}`
                        : "—"}
                    </text>

                    {/* Live RFID Asset Dots Row */}
                    <g transform={`translate(${cfg.x + 18}, ${cfg.y + 158})`}>
                      {zoneAssets.slice(0, 12).map((unit, idx) => (
                        <circle
                          key={unit.id}
                          cx={idx * 18 + 6}
                          cy={10}
                          r="5"
                          fill={
                            unit.status === "In Transit"
                              ? "#F59E0B"
                              : unit.status === "Available"
                                ? "#22C55E"
                                : "#3B82F6"
                          }
                        />
                      ))}
                      <text
                        x={cfg.w - 36}
                        y={14}
                        fill="#a9bbd3"
                        fontSize="10"
                        fontWeight="600"
                        textAnchor="end"
                      >
                        {inTransitWC > 0
                          ? `${inTransitWC} ${t("IN TRANSIT")}`
                          : `${zoneAssets.length} ${t("TAGS")}`}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Animated Transfer Path from Ward C -> Ward B during Surge / Active Task */}
              {showCBCorridorFlow && (
                <g>
                  <path
                    d="M 595 310 L 595 240"
                    fill="none"
                    stroke="#7c9cf5"
                    strokeWidth="5"
                    strokeDasharray="8 6"
                  />
                  <polygon points="595,234 587,248 603,248" fill="#7c9cf5" />
                  <rect
                    x="610"
                    y="258"
                    width="142"
                    height="34"
                    rx="7"
                    fill="#2563EB"
                  />
                  <text
                    x="681"
                    y="273"
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {activeCBTask?.status === "Accepted"
                      ? t("4 WC IN TRANSIT (5G)")
                      : t("AI ROUTE: 4 WC C → B")}
                  </text>
                  <text
                    x="681"
                    y="286"
                    fill="#DBEAFE"
                    fontSize="8.5"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    {t("ETA 3.2 MIN • RFID TRACKED")}
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* 3-hop data path + reader network */}
          <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-foreground">
              <span className="px-2 py-1 rounded bg-white border border-neutral-200">
                {t("RFID tag")}
              </span>
              <span className="text-neutral-400">→</span>
              <span className="px-2 py-1 rounded bg-white border border-neutral-200">
                {t("UHF reader (doorway)")}
              </span>
              <span className="text-neutral-400">
                → {t("Ethernet patch")} →
              </span>
              <span className="px-2 py-1 rounded bg-blue-50 border border-blue-200 text-primary">
                {t("5G indoor gateway")}
              </span>
              <span className="text-neutral-400">→ 5G →</span>
              <span className="px-2 py-1 rounded bg-ink text-white">
                {t("Surge engine · map · dispatch")}
              </span>
              <span className="ml-auto font-mono text-emerald-700">
                {t("simulated loop ·")}{" "}
                {(telemetry[0]?.latencyMs ?? 4.1).toFixed(1)} ms
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
              {READER_NETWORK.map((r) => {
                const held = offWardAssets.filter(
                  (a) =>
                    a.location === r.location && a.status === "Security Hold",
                ).length;
                const last = lastReadAt(r.location);
                return (
                  <div
                    key={r.readerId}
                    className={`rounded-lg border px-2 py-1.5 bg-white ${held > 0 ? "border-[#DC2626]" : "border-neutral-200"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-foreground truncate">
                        {r.readerId}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${held > 0 ? "bg-danger" : "bg-success"}`}
                      />
                    </div>
                    <p className="text-[10px] text-neutral-500 truncate">
                      {t(r.placement)}
                    </p>
                    <p className="text-[10px] font-mono text-primary">
                      {r.gatewayId}
                    </p>
                    <p className="text-[10px] text-neutral-400">
                      {held > 0
                        ? `${held} ${t("on hold")}`
                        : last
                          ? `${t("read")} ${new Date(last).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                          : r.kind === "exit"
                            ? t("controlled exit")
                            : t("online")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Zone Selector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
            {HOSPITAL_ZONES.map((z) => {
              const r = getZoneRisk(z);
              const st = getStatusColor(r?.score ?? 12);
              const active = selectedZone === z;
              return (
                <button
                  key={z}
                  type="button"
                  onClick={() => setSelectedZone(z)}
                  className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#111111] bg-primary-soft text-primary shadow-xs"
                      : "border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold truncate">
                      {locationLabel(z, lang)}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: st.hex }}
                    />
                  </div>
                  <p
                    className={`text-[11px] mt-0.5 tabular-nums ${
                      active ? "text-primary/70" : "text-neutral-500"
                    }`}
                  >
                    {t("risk")} {r?.score ?? 12}% • {r?.availableCount ?? 8} WC
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Live Zone Telemetry & Asset Movement Inspector */}
        <div className="xl:col-span-5 space-y-5">
          <div className="panel p-5">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <MapPin className="h-3.5 w-3.5" />
                  {t(ZONE_COORDS[selectedZone].wingCode)}
                </div>
                <h2 className="text-xl font-bold text-foreground mt-0.5">
                  {locationLabel(selectedZone, lang)}
                </h2>
                <p className="text-xs text-neutral-500">
                  {t(ZONE_COORDS[selectedZone].subtitle)}
                </p>
              </div>
              <RiskGauge score={activeZoneRisk?.score ?? 12} size="sm" />
            </div>

            {/* Prediction Readout */}
            <div className="mt-4 rounded-xl bg-neutral-50 border border-neutral-200 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 mb-1">
                <span>{t("AI Zone Forecast")}</span>
                <span className="tabular-nums">
                  {t("Confidence")}: {activeZoneRisk?.confidence ?? 94}%
                </span>
              </div>
              <p className="text-xs text-foreground leading-relaxed font-medium">
                {activeZoneRisk
                  ? localizeDynamic(activeZoneRisk.prediction, lang)
                  : ""}
              </p>
              <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-neutral-200 text-center">
                <div>
                  <span className="text-[11px] text-neutral-500 block">
                    {t("Available")}
                  </span>
                  <span className="text-base font-bold tabular-nums text-foreground">
                    {activeZoneRisk?.availableCount ?? 8}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 block">
                    {t("Expected Demand")}
                  </span>
                  <span className="text-base font-bold tabular-nums text-foreground">
                    {activeZoneRisk?.expectedDemand ?? 7}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 block">
                    {t("Shortage Gap")}
                  </span>
                  <span
                    className={`text-base font-bold tabular-nums ${
                      (activeZoneRisk?.predictedShortage ?? 0) > 0
                        ? "text-danger"
                        : "text-success"
                    }`}
                  >
                    {activeZoneRisk?.predictedShortage ?? 0}
                  </span>
                </div>
              </div>
            </div>

            {/* Zone Recommendations */}
            {activeZoneRecs.length > 0 && (
              <div className="mt-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {t("Zone Intervention Actions")}
                </h3>
                {activeZoneRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        {localizeDynamic(rec.title, lang)}
                      </p>
                      <p className="text-[11px] text-neutral-600">
                        {t("Priority")}: {t(rec.priority)} • {rec.confidence}%{" "}
                        {t("confidence")}
                      </p>
                    </div>
                    {rec.status === "Actioned" ? (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md shrink-0 inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("Active")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(actionLoading)}
                        onClick={() => createTaskFromRecommendation(rec)}
                        className="px-3 py-1.5 rounded-lg bg-primary hover:bg-blue-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        {t("Dispatch")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Tracked Assets in Zone with Instant 5G Move Simulator */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <Boxes className="h-3.5 w-3.5 text-foreground" />
                  {t("Zone RFID Assets")} ({activeZoneAssets.length})
                </h3>
                <span className="text-[11px] text-neutral-400">
                  {t("Simulate reader scan")}
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {activeZoneAssets.map((unit) => (
                  <div
                    key={unit.id}
                    className="rounded-lg border border-neutral-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          {unit.code}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            unit.status === "Available"
                              ? "bg-emerald-100 text-emerald-800"
                              : unit.status === "In Transit"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {t(unit.status)}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        {t(unit.type)} • {t(unit.lastScanSource)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <ArrowRightLeft className="h-3 w-3 text-neutral-400" />
                      <select
                        aria-label={`${t("Move")} ${unit.code} ${t("to zone")}`}
                        value={unit.location}
                        disabled={Boolean(actionLoading)}
                        onChange={(e) =>
                          moveAsset5G(
                            unit.id,
                            e.target.value as AssetLocation,
                            "Available",
                            "RFID Gate",
                          )
                        }
                        className="max-w-[185px] text-xs border border-neutral-300 rounded-md px-2 py-1 bg-neutral-50 font-medium text-foreground cursor-pointer"
                      >
                        <optgroup label={t("Wards")}>
                          {HOSPITAL_ZONES.map((z) => (
                            <option key={z} value={z}>
                              {locationLabel(z, lang)}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={t("Readers (transit / exits)")}>
                          {READER_SITES.map((z) => (
                            <option key={z} value={z}>
                              {locationLabel(z, lang)}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
