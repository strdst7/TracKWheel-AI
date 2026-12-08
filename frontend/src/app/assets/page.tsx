"use client";

import { useMemo, useState } from "react";
import { Boxes, ScanLine, Search, TrendingDown } from "lucide-react";

import { CoverageBar } from "@/components/coverage-bar";
import { PageHeader } from "@/components/page-header";
import { RiskBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { CATEGORIES, LOCATIONS } from "@/lib/domain";
import type { RiskCell } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";
import { useOps } from "@/store/ops";

export default function AssetsPage() {
  const { state, simulateScan } = useOps();
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("all");

  const riskByKey = useMemo(() => {
    const map = new Map<string, RiskCell>();
    (state?.risks ?? []).forEach((cell) => map.set(`${cell.location_id}:${cell.category_id}`, cell));
    return map;
  }, [state?.risks]);

  if (!state) return null;

  const rows = state.inventory
    .map((item) => ({ item, risk: riskByKey.get(`${item.location_id}:${item.category_id}`) }))
    .filter(({ item }) => location === "all" || item.location_id === location)
    .filter(({ item }) =>
      query.trim().length === 0
        ? true
        : `${item.category_name} ${item.location_name} ${item.category_id}`
            .toLowerCase()
            .includes(query.toLowerCase()),
    )
    .sort((a, b) => (b.risk?.score ?? 0) - (a.risk?.score ?? 0));

  const totalUnits = state.inventory.reduce((acc, item) => acc + item.total, 0);
  const availableUnits = state.inventory.reduce((acc, item) => acc + item.available, 0);
  const utilisation = totalUnits ? 1 - availableUnits / totalUnits : 0;

  return (
    <>
      <PageHeader
        eyebrow="Live inventory"
        title="Assets & stock"
        description="Every unit is reconciled against RFID reads and QR scans. Availability excludes units in use, in maintenance or already in transit."
      />

      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Tracked units</p>
          <p className="num mt-1 text-2xl font-semibold text-ink">{totalUnits}</p>
          <p className="text-[10px] text-ink-muted">{state.inventory.length} inventory cells</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Available now</p>
          <p className="num mt-1 text-2xl font-semibold text-healthy">{availableUnits}</p>
          <p className="text-[10px] text-ink-muted">{Math.round((availableUnits / Math.max(totalUnits, 1)) * 100)}% of fleet</p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Utilisation</p>
          <p className="num mt-1 text-2xl font-semibold text-ink">{Math.round(utilisation * 100)}%</p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-ink" style={{ width: `${utilisation * 100}%` }} />
          </div>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Cells at risk</p>
          <p className="num mt-1 text-2xl font-semibold text-critical">
            {state.risks.filter((r) => r.band !== "healthy").length}
          </p>
          <p className="text-[10px] text-ink-muted">
            {state.risks.filter((r) => r.band === "critical").length} critical ·{" "}
            {state.risks.filter((r) => r.band === "at_risk").length} at risk
          </p>
        </Card>
      </section>

      <Card>
        <CardHeader
          title="Inventory register"
          subtitle="Sorted by risk score · click scan to simulate an RFID consumption event"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter stock…"
                  className="h-8 w-44 rounded-lg border border-line bg-white pl-8 pr-2 text-[12px] text-ink outline-none placeholder:text-ink-muted focus:border-brand"
                />
              </div>
              <select
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] text-ink outline-none focus:border-brand"
              >
                <option value="all">All zones</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          }
        />
        <CardBody className="px-0 pb-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[12px]">
              <thead>
                <tr className="border-y border-line bg-canvas/60 text-[10px] tracking-widest text-ink-muted uppercase">
                  <th className="px-5 py-2 font-semibold">Asset</th>
                  <th className="px-3 py-2 font-semibold">Zone</th>
                  <th className="px-3 py-2 font-semibold">Total</th>
                  <th className="px-3 py-2 font-semibold">Available</th>
                  <th className="px-3 py-2 font-semibold">Coverage</th>
                  <th className="px-3 py-2 font-semibold">Risk</th>
                  <th className="px-3 py-2 font-semibold">Last read</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ item, risk }) => (
                  <tr key={`${item.location_id}:${item.category_id}`} className="border-b border-line/70 last:border-0 hover:bg-canvas/40">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-md bg-canvas text-ink-soft">
                          <Boxes className="size-3.5" />
                        </span>
                        <div>
                          <p className="font-medium text-ink">{item.category_name}</p>
                          <p className="text-[10px] text-ink-muted">
                            {item.in_use} in use · {item.maintenance} service
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-ink-soft">{item.location_name}</td>
                    <td className="num px-3 py-2.5 text-ink">{item.total}</td>
                    <td className="num px-3 py-2.5 font-semibold text-ink">{item.available}</td>
                    <td className="w-52 px-3 py-2.5">
                      <CoverageBar
                        available={item.available}
                        demand={risk?.expected_demand ?? item.rolling_6h_mean}
                        capacity={item.total}
                        band={risk?.band ?? "healthy"}
                        compact
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <RiskBadge band={risk?.band ?? "healthy"} score={risk?.score} />
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-ink-muted">{timeAgo(item.last_scan_at)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className={cn("h-7 px-2 text-[10px]")}
                        onClick={() => void simulateScan(item.category_id, item.location_id)}
                        title="Simulate RFID checkout (−1 available)"
                      >
                        <ScanLine className="size-3.5" /> scan
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[10px] text-ink-muted">
            <span>
              Showing {rows.length} of {state.inventory.length} cells · {CATEGORIES.length} clinical categories
            </span>
            <span className="flex items-center gap-1">
              <TrendingDown className="size-3 text-healthy" />
              Demand forecast updates on every read; risk re-scored in the same loop.
            </span>
          </div>
        </CardBody>
      </Card>
    </>
  );
}
