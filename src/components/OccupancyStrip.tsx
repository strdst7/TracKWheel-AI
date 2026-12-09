"use client";

import React from "react";
import { BedDouble, Minus, Plus, UserPlus } from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import type { HospitalZone } from "@/lib/ai-engine";

export function OccupancyStrip() {
  const { occupancy, risks, adjustOccupancy5G, actionLoading } =
    useTrackWiseStore();

  if (occupancy.length === 0) return null;

  return (
    <section className="bg-white rounded-xl border border-neutral-200 p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-blue-50 flex items-center justify-center">
            <BedDouble className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#111111]">
              Live patient occupancy → wheelchair demand
            </h2>
            <p className="text-xs text-neutral-500">
              Bed-management (ADT) feed. Demand = admissions pending + discharges
              + 1 chair per 10 occupied beds.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
          ADT FEED · LIVE
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {occupancy.map((o) => {
          const pct = Math.round((o.occupiedBeds / o.bedCapacity) * 100);
          const risk = risks.find((r) => r.location === o.location);
          const barColor =
            o.surge ? "bg-[#DC2626]" : pct >= 85 ? "bg-[#F59E0B]" : "bg-[#2563EB]";
          return (
            <div
              key={o.id}
              className={`rounded-xl border p-3.5 ${
                o.surge
                  ? "border-[#DC2626] bg-red-50/40"
                  : "border-neutral-200 bg-neutral-50/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#111111]">
                  {o.location}
                </span>
                {o.surge ? (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#DC2626] text-white">
                    Surge
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-neutral-500 tabular-nums">
                    Risk {risk?.score ?? 12}%
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-baseline justify-between tabular-nums">
                <span className="text-lg font-bold text-[#111111]">
                  {o.occupiedBeds}
                  <span className="text-xs font-normal text-neutral-500">
                    /{o.bedCapacity} beds
                  </span>
                </span>
                <span className="text-xs font-semibold text-neutral-600">
                  {pct}% occupied
                </span>
              </div>
              <div className="mt-1 h-2 w-full rounded-full bg-neutral-200 overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full transition-all duration-500 ${barColor}`}
                />
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1 text-center text-[11px]">
                <div className="rounded bg-white border border-neutral-200 py-1">
                  <p className="text-neutral-500">Admits</p>
                  <p
                    className={`font-bold tabular-nums ${
                      o.surge ? "text-[#DC2626]" : "text-[#111111]"
                    }`}
                  >
                    {o.pendingAdmissions}
                  </p>
                </div>
                <div className="rounded bg-white border border-neutral-200 py-1">
                  <p className="text-neutral-500">Discharges</p>
                  <p className="font-bold tabular-nums text-[#111111]">
                    {o.expectedDischarges}
                  </p>
                </div>
                <div className="rounded bg-blue-50 border border-blue-200 py-1">
                  <p className="text-[#2563EB]">Chairs</p>
                  <p className="font-bold tabular-nums text-[#2563EB]">
                    {o.derivedDemand}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-neutral-500 flex items-center gap-1">
                  <UserPlus className="h-3 w-3" /> Admissions
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={() =>
                      adjustOccupancy5G(o.location as HospitalZone, {
                        pendingAdmissionsDelta: -3,
                      })
                    }
                    className="h-6 w-6 rounded border border-neutral-300 bg-white hover:bg-neutral-100 flex items-center justify-center cursor-pointer disabled:opacity-50"
                    aria-label={`Remove 3 pending admissions from ${o.location}`}
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={() =>
                      adjustOccupancy5G(o.location as HospitalZone, {
                        pendingAdmissionsDelta: 3,
                      })
                    }
                    className="h-6 w-6 rounded bg-[#2563EB] hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                    aria-label={`Add 3 pending admissions to ${o.location}`}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
