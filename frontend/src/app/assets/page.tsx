"use client";

import { useEffect, useState } from "react";
import { Accessibility, Search } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { api } from "@/lib/api";
import { LOCATIONS } from "@/lib/domain";
import type { Asset, AssetStatus, InventoryItem } from "@/lib/types";
import { timeAgo } from "@/lib/utils";
import { useOps } from "@/store/ops";

const STATUSES: AssetStatus[] = ["available", "in_use", "in_transit", "cleaning", "maintenance"];

const STATUS_TONE: Record<AssetStatus, "healthy" | "brand" | "warn" | "neutral"> = {
  available: "healthy",
  in_use: "brand",
  in_transit: "warn",
  cleaning: "warn",
  maintenance: "neutral",
};

const statusLabel = (status: AssetStatus) => status.replace("_", " ");

export default function AssetsPage() {
  const { state } = useOps();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [registryError, setRegistryError] = useState(false);
  const [status, setStatus] = useState<"all" | AssetStatus>("all");
  const [zone, setZone] = useState("all");
  const [query, setQuery] = useState("");

  // Re-fetch the registry whenever a new snapshot is pushed, so WebSocket state
  // updates keep the per-unit table in sync without a page reload. On failure keep
  // the last good list and say so: clearing it would show "0 of 0 units" even
  // though the pushed state still knows every wheelchair.
  useEffect(() => {
    void api
      .assets()
      .then((next) => {
        setAssets(next);
        setRegistryError(false);
      })
      .catch(() => setRegistryError(true));
  }, [state?.generated_at]);

  if (!state) return null;

  const wheelchairs = assets.filter((asset) => asset.category_id === "wheelchair");
  const rows = wheelchairs
    .filter((asset) => status === "all" || asset.status === status)
    .filter((asset) => zone === "all" || asset.location_id === zone)
    .filter((asset) =>
      query.trim().length === 0
        ? true
        : `${asset.code} ${asset.location_name} ${asset.status}`.toLowerCase().includes(query.toLowerCase()),
    );

  const zones = LOCATIONS.map((location) =>
    state.inventory.find((item) => item.location_id === location.id && item.category_id === "wheelchair"),
  ).filter((item): item is InventoryItem => Boolean(item));

  return (
    <>
      <PageHeader
        eyebrow="Live wheelchair ledger"
        title="Inventory"
        description="Every wheelchair as an individual record: asset ID, zone, lifecycle status and last-seen time. Availability counts only units in the available state."
      />

      {registryError ? (
        <p className="mb-4 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-[11px] text-ink-soft">
          Asset registry unavailable — showing the last known units. The zone counts above still come
          from the live pushed state.
        </p>
      ) : null}

      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {zones.map((item) => (
          <Card key={item.location_id} className="p-4">
            <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">{item.location_name}</p>
            <div className="mt-1 flex items-end gap-1.5">
              <p className="num text-2xl font-semibold text-ink">{item.available}</p>
              <p className="pb-0.5 text-[10px] text-ink-muted">available</p>
            </div>
            <p className="text-[10px] text-ink-muted">
              {item.in_use} in use · {item.total} total
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.cleaning > 0 ? <Badge tone="warn">{item.cleaning} cleaning</Badge> : null}
              {item.maintenance > 0 ? <Badge tone="neutral">{item.maintenance} maintenance</Badge> : null}
            </div>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader
          title="Wheelchair registry"
          subtitle={`${rows.length} of ${wheelchairs.length} units · updated on every read`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter units…"
                  className="h-8 w-40 rounded-lg border border-line bg-white pr-2 pl-8 text-[12px] text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />
              </div>
              <select
                value={zone}
                onChange={(event) => setZone(event.target.value)}
                className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] text-ink outline-none focus:border-brand"
              >
                <option value="all">All zones</option>
                {LOCATIONS.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as "all" | AssetStatus)}
                className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] text-ink outline-none focus:border-brand"
              >
                <option value="all">All states</option>
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {statusLabel(option)}
                  </option>
                ))}
              </select>
            </div>
          }
        />
        <CardBody className="px-0 pb-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[12px]">
              <thead>
                <tr className="border-y border-line bg-canvas/60 text-[10px] tracking-widest text-ink-muted uppercase">
                  <th className="px-5 py-2 font-semibold">Asset</th>
                  <th className="px-3 py-2 font-semibold">Zone</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((asset) => (
                  <tr
                    key={asset.code}
                    className="border-b border-line/70 last:border-0 hover:bg-canvas/40"
                  >
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-md bg-canvas text-ink-soft">
                          <Accessibility className="size-3.5" />
                        </span>
                        <span className="num font-medium text-ink">{asset.code}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-ink-soft">{asset.location_name}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={STATUS_TONE[asset.status]}>{statusLabel(asset.status)}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-ink-muted">{timeAgo(asset.last_seen_at)}</td>
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-[11px] text-ink-muted">
                      No wheelchairs match this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[10px] text-ink-muted">
            <span>
              Registry is asset-level: one row per physical wheelchair, counts are derived from it.
            </span>
            <span>Available units only count toward availability.</span>
          </div>
        </CardBody>
      </Card>
    </>
  );
}
