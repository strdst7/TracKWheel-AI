"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  Activity,
  Boxes,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";

import { DemoBar } from "@/components/demo-bar";
import { cn } from "@/lib/utils";
import { useOps } from "@/store/ops";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assets", label: "Inventory", icon: Boxes },
  { href: "/recommendations", label: "Recommendations", icon: Sparkles },
  { href: "/tasks", label: "Workforce", icon: ClipboardList },
  { href: "/digital-twin", label: "Digital twin", icon: Building2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { init, state, mode, connected, busy, notice, dismissNotice, triggerSurge, resetScenario, setProfile } = useOps();

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => dismissNotice(), 7000);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);

  const surgeActive = Boolean(state?.surges.length);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-line bg-white px-4 py-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-1">
          <span className="relative flex size-9 items-center justify-center rounded-xl bg-ink text-white">
            <Activity className="size-4" />
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-healthy" />
          </span>
          <span>
            <span className="block text-[15px] leading-tight font-semibold tracking-tight text-ink">TrackWise AI</span>
            <span className="block text-[10px] tracking-widest text-ink-muted uppercase">Predictive inventory</span>
          </span>
        </Link>

        <nav className="mt-7 space-y-1">
          {NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                  active ? "bg-ink text-white" : "text-ink-soft hover:bg-canvas hover:text-ink",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/recommendations" && state?.recommendations.length ? (
                  <span
                    className={cn(
                      "num ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      active ? "bg-white/15 text-white" : "bg-critical-soft text-critical",
                    )}
                  >
                    {state.recommendations.length}
                  </span>
                ) : null}
                {item.href === "/tasks" && state?.facility.open_tasks ? (
                  <span
                    className={cn(
                      "num ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      active ? "bg-white/15 text-white" : "bg-canvas text-ink-soft",
                    )}
                  >
                    {state.facility.open_tasks}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 rounded-xl border border-line bg-canvas/60 p-3">
          <p className="text-[10px] font-semibold tracking-widest text-ink-muted uppercase">Facility health</p>
          <div className="mt-1 flex items-end justify-between">
            <p className="num text-2xl font-semibold text-ink">{state ? state.facility.health.toFixed(1) : "—"}</p>
            <span className="text-[10px] text-ink-muted">/ 100</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-healthy transition-all duration-700"
              style={{ width: `${state?.facility.health ?? 0}%` }}
            />
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-ink-muted">
            {state ? `${state.facility.critical_alerts} critical · ${state.facility.recommendations} AI plans` : "syncing"}
          </p>
        </div>

        <div className="mt-auto space-y-2 border-t border-line pt-4">
          <p className="text-[10px] leading-relaxed text-ink-muted">
            {state?.facility.name}
            <br />
            {state?.facility.region} · {state?.facility.beds} beds
          </p>
          <p className="text-[9px] leading-relaxed text-ink-muted/80">
            XGBoost/HGB demand model · calibrated risk curve
            <br />
            {mode === "live" ? state?.telemetry.edge_node : "offline snapshot"}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-ink text-white">
                <Activity className="size-4" />
              </span>
              <span className="text-sm font-semibold">TrackWise AI</span>
            </Link>
            <nav className="scroll-thin ml-1 flex flex-1 gap-1 overflow-x-auto">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
                    pathname === item.href ? "bg-ink text-white" : "bg-canvas text-ink-soft",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="mt-2 lg:mt-0">
            {state ? (
              <DemoBar
                mode={mode}
                connected={connected}
                surge={surgeActive}
                telemetry={state.telemetry}
                busy={busy}
                onSurge={() => void triggerSurge()}
                onReset={() => void resetScenario()}
                onProfile={(profile) => void setProfile(profile)}
              />
            ) : (
              <div className="h-9" />
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
          {state ? (
            children
          ) : mode === "offline" ? (
            <div className="mx-auto max-w-md pt-10">
              <div className="card p-6">
                <p className="text-[13px] font-semibold text-ink">Backend unreachable</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                  Start the API (make backend) to get live numbers. Nothing is invented offline.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-ink-muted">
              <Loader2 className="size-6 animate-spin" />
              <p className="text-sm">Synchronising facility state…</p>
            </div>
          )}
        </main>
      </div>

      {notice ? (
        <div className="animate-rise fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-2 rounded-xl border border-line bg-ink px-4 py-3 text-white shadow-xl">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <p className="text-[12px] leading-relaxed">{notice}</p>
          <button type="button" onClick={dismissNotice} className="ml-1 text-white/60 hover:text-white" aria-label="Dismiss">
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
