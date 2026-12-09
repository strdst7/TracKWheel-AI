"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  Accessibility,
  Activity,
  Battery,
  BedDouble,
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  HeartPulse,
  MapPin,
  MoreHorizontal,
  QrCode,
  Radio,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { HOSPITAL_ZONES } from "@/lib/ai-engine";
import { READER_SITES, readerFor, type AssetLocation } from "@/lib/readers";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  IconButton,
  PageHeading,
  Panel,
  type Tone,
} from "@/components/ui/clinical";
import { downloadCsv } from "@/lib/export";
import { useLanguage, locationLabel } from "@/lib/i18n";

const TYPES = [
  "Wheelchair",
  "Transport Bed",
  "Emergency Cart",
  "Portable Medical Equipment",
];
const PAGE_SIZE = 12;
const STATUS_TONES: Record<string, Tone> = {
  Available: "success",
  "In Use": "primary",
  "In Transit": "warning",
  "Security Hold": "danger",
};

export default function AssetsPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <InventoryWorkspace />
    </Suspense>
  );
}

function InventoryWorkspace() {
  const { assets, moveAsset5G, actionLoading, storyPlaying, loading } =
    useTrackWiseStore();
  const { t, lang } = useLanguage();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [targetZone, setTargetZone] = useState<AssetLocation>("Ward A");
  const [targetStatus, setTargetStatus] = useState("Available");
  const query = params.get("q") || "";
  useEffect(() => {
    setSearch(query);
    setPage(1);
  }, [query]);

  const selected = assets.find((asset) => asset.id === selectedId);
  const matching = assets.filter(
    (asset) =>
      (zone === "all" || asset.location === zone) &&
      (type === "all" || asset.type === type) &&
      (status === "all" || asset.status === status) &&
      `${asset.code} ${asset.rfidTag} ${asset.type} ${asset.location}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const shown = matching.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const available = assets.filter(
    (asset) => asset.status === "Available",
  ).length;
  const inUse = assets.filter((asset) => asset.status === "In Use").length;
  const inTransit = assets.filter(
    (asset) => asset.status === "In Transit",
  ).length;
  const holds = assets.filter(
    (asset) => asset.status === "Security Hold",
  ).length;
  const busy = Boolean(actionLoading) || storyPlaying;
  const hasFilters =
    !!search || zone !== "all" || type !== "all" || status !== "all";
  const resetFilters = () => {
    setSearch("");
    setZone("all");
    setType("all");
    setStatus("all");
    setPage(1);
  };
  const manageAsset = (id: number) => {
    const asset = assets.find((item) => item.id === id);
    if (!asset) return;
    setSelectedId(id);
    setTargetZone(asset.location as AssetLocation);
    setTargetStatus(
      asset.status === "Security Hold" ? "Available" : asset.status,
    );
  };
  const recordScan = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    await moveAsset5G(selected.id, targetZone, targetStatus, "RFID Gate");
    setSelectedId(null);
  };
  const exportInventory = () =>
    downloadCsv(
      `trackwheels-equipment-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        [
          "Asset code",
          "Equipment type",
          "Location",
          "Status",
          "RFID tag",
          "Last detected",
        ],
        ...matching.map((asset) => [
          asset.code,
          asset.type,
          asset.location,
          asset.status,
          asset.rfidTag,
          new Date(asset.updatedAt).toISOString(),
        ]),
      ],
    );

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow={t("Equipment intelligence")}
        title={t("Inventory & assets")}
        description={t(
          "Locate wheelchairs, beds, crash carts and portable equipment, and see what is ready to use.",
        )}
        actions={
          <Button variant="secondary" onClick={exportInventory}>
            <Download size={14} />
            {t("Export inventory")}
          </Button>
        }
      />
      <div className="metric-grid">
        {[
          {
            label: t("Tracked equipment"),
            value: assets.length,
            hint: t("Wheelchairs, beds & clinical equipment"),
            Icon: Box,
            tone: "primary" as Tone,
          },
          {
            label: t("Available now"),
            value: available,
            hint: t("Ready for immediate clinical use"),
            Icon: Accessibility,
            tone: "success" as Tone,
          },
          {
            label: t("Currently in use"),
            value: inUse,
            hint: `${inTransit} ${t("additional assets in transit")}`,
            Icon: Activity,
            tone: "primary" as Tone,
          },
          {
            label: t("Security holds"),
            value: holds,
            hint: holds
              ? t("Movement requires investigation")
              : t("No unauthorized exits detected"),
            Icon: ShieldAlert,
            tone: holds ? ("danger" as Tone) : ("neutral" as Tone),
          },
        ].map(({ label, value, hint, Icon, tone }) => (
          <Panel className="metric-card" key={label}>
            <div className="metric-heading">
              <span>{t(label)}</span>
              <span
                className={`metric-icon ${tone === "success" ? "bg-success-soft text-success" : tone === "danger" ? "bg-danger-soft text-danger" : ""}`}
              >
                <Icon size={16} />
              </span>
            </div>
            <div className="metric-main">
              <span className="metric-number">
                {loading && !assets.length ? "—" : value}
              </span>
              <span className="metric-denominator">{t("assets")}</span>
            </div>
            <p className="metric-footer">{t(hint)}</p>
          </Panel>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="filter-bar">
          <div className="input-with-icon">
            <Search size={14} />
            <input
              aria-label={t("Search inventory")}
              placeholder={t("Search code, type or RFID tag…")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal size={13} className="text-neutral-400" />
            <select
              aria-label={t("Filter by location")}
              value={zone}
              onChange={(event) => {
                setZone(event.target.value);
                setPage(1);
              }}
              className="border border-border bg-white px-2.5 text-[11px]"
            >
              <option value="all">{t("All locations")}</option>
              {[...HOSPITAL_ZONES, ...READER_SITES].map((location) => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Filter by asset type")}
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
              className="border border-border bg-white px-2.5 text-[11px]"
            >
              <option value="all">{t("All equipment")}</option>
              {TYPES.map((value) => (
                <option key={value}>{t(value)}</option>
              ))}
            </select>
            <select
              aria-label={t("Filter by status")}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="border border-border bg-white px-2.5 text-[11px]"
            >
              <option value="all">{t("All statuses")}</option>
              {Object.keys(STATUS_TONES).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                {t("Clear filters")}
              </Button>
            )}
          </div>
        </div>
        <div>
          <div className="relative overflow-x-auto">
            <table className="equipment-table min-w-[780px]">
              <thead>
                <tr>
                  <th scope="col">{t("Equipment")}</th>
                  <th scope="col">{t("Location")}</th>
                  <th scope="col">{t("Availability")}</th>
                  <th scope="col">{t("Last detected")}</th>
                  <th scope="col">{t("RFID tag")}</th>
                  <th scope="col">
                    <span className="sr-only">{t("Actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((asset) => {
                  const Icon =
                    asset.type === "Wheelchair"
                      ? Accessibility
                      : asset.type === "Transport Bed"
                        ? BedDouble
                        : asset.type === "Emergency Cart"
                          ? HeartPulse
                          : Activity;
                  return (
                    <tr key={asset.id}>
                      <td>
                        <button
                          className="flex items-center gap-3 text-left"
                          onClick={() => manageAsset(asset.id)}
                          aria-label={`${t("Manage")} ${asset.code}`}
                        >
                          <span className="fleet-icon">
                            <Icon size={17} />
                          </span>
                          <span>
                            <strong className="font-medium text-foreground">
                              {asset.code}
                            </strong>
                            <small className="mt-1 block text-[10px] text-neutral-400">
                              {t(asset.type)}
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="flex items-center gap-1.5">
                          <MapPin size={11} className="text-neutral-400" />
                          {locationLabel(asset.location, lang)}
                        </span>
                        <small className="mt-1 block text-[9px] text-neutral-400">
                          {readerFor(asset.location).readerId}
                        </small>
                      </td>
                      <td>
                        <Badge
                          tone={STATUS_TONES[asset.status] || "neutral"}
                          dot
                        >
                          {t(asset.status)}
                        </Badge>
                      </td>
                      <td>
                        <span>
                          {new Date(asset.updatedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <small className="mt-1 block text-[9px] text-neutral-400">
                          {t(asset.lastScanSource)}
                        </small>
                      </td>
                      <td>
                        <code className="text-[10px] text-neutral-500">
                          {asset.rfidTag}
                        </code>
                        <span className="mt-1 flex items-center gap-1 text-[9px] text-neutral-400">
                          <Battery size={11} />
                          {asset.batteryPct}% {t("tag battery")}
                        </span>
                      </td>
                      <td>
                        <IconButton
                          label={`${t("Actions")} ${asset.code}`}
                          onClick={() => manageAsset(asset.id)}
                        >
                          <MoreHorizontal size={17} />
                        </IconButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!shown.length && (
              <EmptyState
                icon={Search}
                title={
                  loading
                    ? t("Loading tracked assets…")
                    : t("No equipment matches")
                }
                description={t(
                  "Try another search, location, or availability filter.",
                )}
                action={
                  !loading && hasFilters ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={resetFilters}
                    >
                      {t("Clear filters")}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
          <div className="table-footer">
            <span>
              {matching.length
                ? `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, matching.length)} ${t("of")} ${matching.length} ${t("assets")}`
                : t("0 matching assets")}
            </span>
            <div className="flex items-center gap-2">
              <span>
                {t("Page")} {safePage} {t("of")} {totalPages}
              </span>
              <IconButton
                label={t("Previous page")}
                disabled={safePage === 1}
                onClick={() => setPage(safePage - 1)}
              >
                <ChevronLeft size={15} />
              </IconButton>
              <IconButton
                label={t("Next page")}
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
              >
                <ChevronRight size={15} />
              </IconButton>
            </div>
          </div>
        </div>
        <div className="panel-note">
          <Radio size={12} />
          {t(
            "Simulated reader updates recalculate location, availability, and zone risk.",
          )}
        </div>
      </Panel>

      <Dialog
        open={selectedId !== null && !!selected}
        onClose={() => setSelectedId(null)}
        title={
          selected ? `${t("Equipment")} · ${selected.code}` : t("Equipment")
        }
        description={
          selected
            ? `${selected.type} · ${selected.location}`
            : "Record a reader update."
        }
      >
        {selected && (
          <>
            <form onSubmit={recordScan} className="space-y-5">
              <div className="flex items-center justify-between rounded-lg bg-neutral-50 p-3">
                <code className="text-[11px] text-muted">
                  {selected.rfidTag}
                </code>
                <Badge tone={STATUS_TONES[selected.status] || "neutral"} dot>
                  {t(selected.status)}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium">
                  {t("Reader location")}
                  <select
                    value={targetZone}
                    onChange={(event) =>
                      setTargetZone(event.target.value as AssetLocation)
                    }
                    className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
                  >
                    <optgroup label={t("Clinical zones")}>
                      {HOSPITAL_ZONES.map((location) => (
                        <option key={location}>
                          {locationLabel(location, lang)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t("Transit & controlled exits")}>
                      {READER_SITES.map((location) => (
                        <option key={location}>{location}</option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <label className="text-xs font-medium">
                  {t("Equipment availability")}
                  <select
                    value={targetStatus}
                    onChange={(event) => setTargetStatus(event.target.value)}
                    className="mt-2 w-full border border-border bg-white px-3 py-2 text-xs"
                  >
                    {["Available", "In Use", "In Transit"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                {t(
                  "This simulates an RFID reader scan. Controlled exits check for a transfer order and may place equipment on a security hold.",
                )}
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setSelectedId(null)}>
                  {t("Cancel")}
                </Button>
                <Button type="submit" disabled={busy}>
                  <Radio size={14} />
                  {t("Record reader scan")}
                </Button>
              </div>
            </form>
            <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-border pt-4">
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={async () => {
                  await moveAsset5G(
                    selected.id,
                    selected.location as AssetLocation,
                    selected.status === "Available" ? "In Use" : "Available",
                    "QR Scan",
                  );
                  setSelectedId(null);
                }}
              >
                <QrCode size={12} />
                {selected.status === "Available"
                  ? t("QR check-out")
                  : t("QR release")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-danger hover:bg-danger-soft hover:text-danger"
                disabled={busy || selected.status === "Security Hold"}
                onClick={async () => {
                  await moveAsset5G(
                    selected.id,
                    "Main Gate",
                    selected.status,
                    "RFID Gate",
                  );
                  setSelectedId(null);
                }}
              >
                <ShieldAlert size={12} />
                {t("Simulate gate exit")}
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
