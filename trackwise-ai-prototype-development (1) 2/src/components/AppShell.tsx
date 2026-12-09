"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Box,
  BrainCircuit,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  Map,
  Menu,
  Monitor,
  Play,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  X,
} from "lucide-react";
import { useTrackWiseStore } from "@/store/useTrackWiseStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { PorterPhone } from "@/components/PorterPhone";
import { useLanguage, locationLabel, localizeDynamic } from "@/lib/i18n";
import {
  Badge,
  BrandMark,
  Button,
  Dialog,
  EmptyState,
  IconButton,
} from "@/components/ui/clinical";

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/digital-twin", label: "Live facility map", icon: Map },
      { href: "/assets", label: "Inventory & assets", icon: Box },
    ],
  },
  {
    label: "Intelligence & coordination",
    items: [
      {
        href: "/recommendations",
        label: "AI recommendations",
        icon: BrainCircuit,
      },
      { href: "/tasks", label: "Workforce tasks", icon: ClipboardList },
      { href: "/mobile", label: "Porter workspace", icon: Smartphone },
    ],
  },
];
const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
const STAGES = [
  "baseline",
  "surge_detected",
  "task_created",
  "task_accepted",
  "mitigated",
];
const STEP_LABELS = ["Baseline", "Predict", "Dispatch", "Transfer", "Prevent"];
const SCENARIO_STEPS = {
  baseline: {
    action: "ward_b_surge" as const,
    label: "Simulate patient surge",
  },
  surge_detected: {
    action: "create_surge_task" as const,
    label: "Dispatch transfer",
  },
  task_created: { action: "accept_surge_task" as const, label: "Accept task" },
  task_accepted: {
    action: "complete_surge_task" as const,
    label: "Verify arrival",
  },
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const polling = useRef(false);
  const {
    summary,
    risks,
    assets,
    loading,
    fetchSnapshot,
    runScenarioAction,
    actionLoading,
    live5GEnabled,
    toggleLive5G,
    lastSyncedAt,
    toastMessage,
    clearToast,
    storyCaption,
    storyPlaying,
    playStory,
    dismissStory,
  } = useTrackWiseStore();
  const {
    panel,
    density,
    highContrast,
    openPanel,
    closePanel,
    setDensity,
    setHighContrast,
  } = useWorkspaceStore();
  const { t, lang, setLang } = useLanguage();

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);
  useEffect(() => {
    if (!live5GEnabled) return;
    const timer = setInterval(async () => {
      const current = useTrackWiseStore.getState();
      if (
        polling.current ||
        current.actionLoading ||
        current.storyPlaying ||
        document.visibilityState === "hidden"
      )
        return;
      polling.current = true;
      try {
        await fetchSnapshot(true);
      } finally {
        polling.current = false;
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [live5GEnabled, fetchSnapshot]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(clearToast, 6500);
    return () => clearTimeout(timer);
  }, [toastMessage, clearToast]);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("trackwheels:display") || "{}",
      );
      if (saved.density === "compact" || saved.density === "comfortable")
        setDensity(saved.density);
      if (typeof saved.highContrast === "boolean")
        setHighContrast(saved.highContrast);
    } catch {
      /* Storage may be restricted in embedded previews. */
    }
    setPreferencesLoaded(true);
  }, [setDensity, setHighContrast]);
  useEffect(() => {
    if (!preferencesLoaded) return;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.contrast = highContrast
      ? "high"
      : "standard";
    try {
      localStorage.setItem(
        "trackwheels:display",
        JSON.stringify({ density, highContrast }),
      );
    } catch {
      /* Keep preferences for this session. */
    }
  }, [density, highContrast, preferencesLoaded]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPanel("search");
      }
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [openPanel]);
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const stage = summary?.demoStage ?? "baseline";
  const nextStep = stage === "mitigated" ? null : SCENARIO_STEPS[stage];
  const activeStep = STAGES.indexOf(stage);
  const pageName = t(
    NAV_ITEMS.find((item) => item.href === pathname)?.label ?? "Workspace",
  );
  const riskAlerts = risks.filter((risk) => risk.score >= 40);
  const securityAlerts = assets.filter(
    (asset) => asset.status === "Security Hold",
  );
  const alertCount = riskAlerts.length + securityAlerts.length;
  const filteredNav = NAV_ITEMS.filter(
    (item) =>
      item.label.toLowerCase().includes(query.toLowerCase().trim()) ||
      t(item.label).toLowerCase().includes(query.toLowerCase().trim()),
  );
  const filteredAssets =
    query.trim().length > 1
      ? assets
          .filter((asset) =>
            `${asset.code} ${asset.type} ${locationLabel(asset.location, lang)}`
              .toLowerCase()
              .includes(query.toLowerCase().trim()),
          )
          .slice(0, 5)
      : [];
  const goTo = (url: string) => {
    closePanel();
    setQuery("");
    router.push(url);
  };
  const busy = Boolean(actionLoading) || storyPlaying;

  if (pathname.startsWith("/mobile")) return <>{children}</>;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {t("Skip to main content")}
      </a>
      {menuOpen && (
        <button
          className="mobile-nav-backdrop"
          aria-label={t("Close navigation")}
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${menuOpen ? "is-open" : ""}`}
        aria-label={t("Main navigation")}
      >
        <Link href="/" className="brand" aria-label="TrackWheels home">
          <BrandMark />
          <div>
            <div className="brand-name">TrackWheels</div>
            <div className="brand-tagline">{t("Hospital intelligence")}</div>
          </div>
        </Link>
        <div className="hospital-context">
          <span className="hospital-context-icon">
            <Building2 size={17} />
          </span>
          <div>
            <strong>{t("Central General Hospital")}</strong>
            <small>{t("Main campus · Demo facility")}</small>
          </div>
        </div>
        <nav>
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{t(group.label)}</p>
              {group.items.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`nav-item ${pathname === href ? "active" : ""}`}
                  aria-current={pathname === href ? "page" : undefined}
                >
                  <Icon size={17} />
                  <span>{t(label)}</span>
                  {href === "/tasks" && !!summary?.openTasksCount && (
                    <span className="nav-count">{summary.openTasksCount}</span>
                  )}
                  {href === "/recommendations" &&
                    !!summary?.criticalZonesCount && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-red-400" />
                    )}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p className="nav-group-label">{t("Workspace tools")}</p>
          <button
            className="nav-item w-full"
            onClick={() => openPanel("appearance")}
          >
            <SlidersHorizontal size={17} />
            {t("Appearance")}
          </button>
          <button className="nav-item w-full" onClick={() => openPanel("help")}>
            <CircleHelp size={17} />
            {t("Quick guide")}
          </button>
          <div className="network-card">
            <div className="network-card-heading">
              <Radio
                size={14}
                className={
                  live5GEnabled ? "text-emerald-400" : "text-neutral-400"
                }
              />
              <span>{t("Ultra5G network")}</span>
              <span
                className={`ml-auto h-1.5 w-1.5 rounded-full ${live5GEnabled ? "bg-emerald-400" : "bg-neutral-400"}`}
              />
            </div>
            <p>
              {t("RFID readers")} → {t("5G indoor gateway")}
              <br />
              {t("Connected to the operations engine")}
            </p>
            <div className="network-card-bottom">
              <span>{t("7 reader locations")}</span>
              <span>{t("Simulated feed")}</span>
            </div>
          </div>
          <div className="sidebar-footer">
            <ShieldCheck size={13} />
            <span>{t("AINXT 2026 · Demo workspace")}</span>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="flex items-center gap-2">
            <IconButton
              label={t("Open navigation")}
              className="mobile-menu-toggle"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={19} />
            </IconButton>
            <div className="breadcrumbs">
              <Building2 size={15} className="text-neutral-400" />
              <span className="breadcrumb-parent">{t("Workspace")}</span>
              <ChevronRight
                size={12}
                className="breadcrumb-parent text-neutral-300"
              />
              <strong>{pageName}</strong>
            </div>
          </div>
          <div className="header-controls">
            <button
              className="search-trigger"
              onClick={() => openPanel("search")}
              aria-label={t("Search workspace")}
            >
              <Search size={14} />
              <span>{t("Search workspace...")}</span>
              <kbd>⌘ K</kbd>
            </button>
            <div
              className="flex items-center rounded-lg border border-border bg-neutral-50 p-0.5"
              role="group"
              aria-label="Language / Bahasa"
            >
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold ${lang === "en" ? "bg-primary text-white" : "text-neutral-500 hover:text-primary"}`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={lang === "ms"}
                onClick={() => setLang("ms")}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold ${lang === "ms" ? "bg-primary text-white" : "text-neutral-500 hover:text-primary"}`}
              >
                BM
              </button>
            </div>
            <button
              onClick={toggleLive5G}
              aria-label={
                live5GEnabled
                  ? t("Pause live updates")
                  : t("Resume live updates")
              }
              title={
                lastSyncedAt
                  ? `${t("Last sync")} ${lastSyncedAt}`
                  : t("Connecting to the database")
              }
            >
              <Badge tone={live5GEnabled ? "success" : "warning"} dot>
                <span className="live-sync-label">
                  {live5GEnabled ? t("Live sync") : t("Paused")}
                </span>
              </Badge>
            </button>
            <span className="header-divider" />
            <IconButton
              label={`${t("Notifications")}${alertCount ? `, ${alertCount} ${t("require attention")}` : ""}`}
              onClick={() => openPanel("notifications")}
            >
              <Bell size={18} />
              {alertCount > 0 && <span className="notification-dot" />}
            </IconButton>
            <div className="flex items-center gap-2.5">
              <div className="profile-avatar" aria-hidden="true">
                OL
              </div>
              <div className="profile-detail">
                <p className="profile-name">{t("Operations lead")}</p>
                <p className="profile-role">{t("Hospital workspace")}</p>
              </div>
            </div>
          </div>
        </header>

        <div
          className="scenario-toolbar"
          aria-label={t("Patient surge simulation controls")}
        >
          <div className="demo-context">
            <FlaskConical size={13} />
            <span className="scenario-context-label">
              {t("Ward B simulation")}
            </span>
            <div className="scenario-steps">
              {STEP_LABELS.map((label, index) => (
                <div key={label} className="flex items-center gap-1.5">
                  <span
                    className={`scenario-step ${index === activeStep ? "is-current" : ""} ${index < activeStep ? "is-complete" : ""}`}
                    aria-current={index === activeStep ? "step" : undefined}
                  >
                    <span>
                      {index < activeStep ? <Check size={10} /> : index + 1}
                    </span>
                    <span className="scenario-step-label">{t(label)}</span>
                  </span>
                  {index < 4 && <i className="scenario-step-line" />}
                </div>
              ))}
            </div>
          </div>
          <div className="scenario-actions">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy || !summary}
              onClick={() => void playStory()}
            >
              <Play size={12} />
              <span className="story-play-label">
                {storyPlaying ? t("Demo running…") : t("Guided demo")}
              </span>
            </Button>
            {nextStep ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || !summary}
                onClick={() => void runScenarioAction(nextStep.action)}
              >
                {actionLoading === nextStep.action
                  ? "Updating…"
                  : t(nextStep.label)}
                <ArrowRight size={12} />
              </Button>
            ) : (
              <Badge tone="success" dot>
                Shortage prevented
              </Badge>
            )}
            <IconButton
              label={t("Reset demo")}
              disabled={busy || !summary}
              onClick={() => void runScenarioAction("reset")}
            >
              <RotateCcw size={13} />
            </IconButton>
          </div>
        </div>

        {storyCaption && (
          <div className="story-caption" role="status">
            <span className="story-caption-number">{storyCaption.step}</span>
            <div className="flex-1">
              <p className="text-[10px] font-semibold text-primary">
                {t("Guided demo")} · {t(storyCaption.title)}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">
                {localizeDynamic(storyCaption.text, lang)}
              </p>
            </div>
            {!storyPlaying && (
              <IconButton label="Dismiss demo narration" onClick={dismissStory}>
                <X size={15} />
              </IconButton>
            )}
          </div>
        )}
        <main id="main-content" className="shell-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="workspace-footer">
          <span>
            <ShieldCheck size={12} />
            TrackWheels · {t("Built for better hospital flow")}
          </span>
          <span>
            {t("Demonstration environment · No patient-identifiable data")}
          </span>
        </footer>
      </div>

      <button
        className={`phone-launcher ${stage === "task_created" || stage === "task_accepted" ? "has-task" : ""}`}
        onClick={() => openPanel("porter")}
      >
        <Smartphone size={15} />
        {t("Porter phone")}
        {stage === "task_created" && (
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
        )}
      </button>
      {toastMessage && (
        <div
          className={`toast toast-${toastMessage.tone}`}
          role={toastMessage.tone === "critical" ? "alert" : "status"}
        >
          {toastMessage.tone === "critical" ? (
            <ShieldAlert size={19} className="shrink-0 text-danger" />
          ) : (
            <CheckCircle2 size={19} className="shrink-0 text-success" />
          )}
          <span className="flex-1">
            {localizeDynamic(toastMessage.text, lang)}
          </span>
          <IconButton label={t("Dismiss notification")} onClick={clearToast}>
            <X size={15} />
          </IconButton>
        </div>
      )}

      <Dialog
        open={panel === "search"}
        onClose={closePanel}
        title={t("Search workspace")}
        description={t("Jump to a page or find a tracked asset.")}
      >
        <div className="command-input">
          <Search size={17} className="text-muted" />
          <input
            autoFocus
            aria-label={t("Search pages or equipment")}
            placeholder="Try “wheelchair”, “Ward B”, or an asset code"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="mt-4">
          <p className="eyebrow">Workspace pages</p>
          {filteredNav.map(({ href, label, icon: Icon }) => (
            <button
              key={href}
              className="command-result"
              onClick={() => goTo(href)}
            >
              <Icon size={17} />
              <span>{t(label)}</span>
              <ChevronRight size={13} className="ml-auto text-neutral-300" />
            </button>
          ))}
          {!filteredNav.length && !filteredAssets.length && (
            <EmptyState
              icon={Search}
              title={t("No matching results")}
              description={t(
                "Try an asset code, equipment type, or page name.",
              )}
            />
          )}
        </div>
        {filteredAssets.length > 0 && (
          <div className="mt-4 border-t border-border pt-4">
            <p className="eyebrow">Equipment matches</p>
            {filteredAssets.map((asset) => (
              <button
                key={asset.id}
                className="command-result"
                onClick={() =>
                  goTo(`/assets?q=${encodeURIComponent(asset.code)}`)
                }
              >
                <Box size={16} />
                <span>
                  <strong className="font-medium">{asset.code}</strong>
                  <small className="ml-2 text-muted">
                    {locationLabel(asset.location, lang)}
                  </small>
                </span>
                <Badge
                  tone={asset.status === "Available" ? "success" : "neutral"}
                  className="ml-auto"
                >
                  {asset.status}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </Dialog>

      <Dialog
        open={panel === "notifications"}
        onClose={closePanel}
        title={t("Operational alerts")}
        description={`${alertCount} ${alertCount === 1 ? t("item needs") : t("items need")} ${t("your attention.")}`}
        sheet
      >
        {loading && !summary ? (
          <div className="skeleton h-24" />
        ) : alertCount === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t("You're all caught up")}
            description={t(
              "No high-risk zones or security holds in the current snapshot.",
            )}
          />
        ) : (
          <div className="space-y-4">
            {securityAlerts.map((asset) => (
              <div
                key={asset.id}
                className="rounded-xl border border-red-100 bg-danger-soft p-4"
              >
                <Badge tone="danger">{t("Security hold")}</Badge>
                <h3 className="mt-2 text-sm font-semibold">
                  {asset.code} at {locationLabel(asset.location, lang)}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {t(
                    "A reader detected movement without a matching transfer order.",
                  )}
                </p>
                <button
                  onClick={() =>
                    goTo(`/assets?q=${encodeURIComponent(asset.code)}`)
                  }
                  className="text-link mt-3"
                >
                  {t("Review equipment")}
                  <ArrowRight size={12} />
                </button>
              </div>
            ))}
            {riskAlerts.map((risk) => (
              <div key={risk.id} className="panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">
                    {locationLabel(risk.location, lang)}
                  </h3>
                  <Badge tone={risk.score >= 75 ? "danger" : "warning"}>
                    {risk.score}% {t("risk")}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {localizeDynamic(risk.prediction, lang)}
                </p>
                <button
                  className="text-link mt-3"
                  onClick={() => goTo("/recommendations")}
                >
                  {t("Review recommendations")}
                  <ArrowRight size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Dialog>

      <Dialog
        open={panel === "appearance"}
        onClose={closePanel}
        title={t("Workspace appearance")}
        description={t("A calmer view for focused hospital operations.")}
        sheet
      >
        <div className="space-y-7">
          <div>
            <span className="preference-label">{t("Clinical Blue")}</span>
            <div className="theme-swatch">
              <span style={{ background: "#14263e", width: "22%" }} />
              <span style={{ background: "#3c5edb", width: "19%" }} />
              <span style={{ background: "#edf8f2", width: "19%" }} />
              <span style={{ background: "#f5f7fb", width: "20%" }} />
              <span style={{ background: "#fff", width: "20%" }} />
            </div>
            <p className="preference-description">
              Deep navy navigation, clinical blue actions, and calm,
              high-legibility surfaces. Green, amber, and red are reserved for
              operational status.
            </p>
          </div>
          <div>
            <span className="preference-label">{t("Information density")}</span>
            <div className="preference-options">
              <button
                className="preference-option"
                aria-pressed={density === "comfortable"}
                onClick={() => setDensity("comfortable")}
              >
                <Monitor size={19} className="mb-3" />
                {t("Comfortable")}
                <p className="mt-1 text-[10px] opacity-70">
                  Room to read and focus
                </p>
              </button>
              <button
                className="preference-option"
                aria-pressed={density === "compact"}
                onClick={() => setDensity("compact")}
              >
                <LayoutDashboard size={19} className="mb-3" />
                {t("Compact")}
                <p className="mt-1 text-[10px] opacity-70">
                  More data on screen
                </p>
              </button>
            </div>
          </div>
          <label className="flex items-start justify-between gap-5 rounded-lg border border-border p-4 cursor-pointer">
            <span>
              <strong className="text-xs font-semibold">
                {t("Higher contrast")}
              </strong>
              <p className="preference-description">
                {t("Stronger text and panel boundaries for easier scanning.")}
              </p>
            </span>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(event) => setHighContrast(event.target.checked)}
              className="mt-1 h-4 w-4"
            />
          </label>
          <p className="text-[10px] leading-relaxed text-muted">
            Preferences are saved on this device. System reduced-motion settings
            are respected automatically.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setDensity("comfortable");
              setHighContrast(false);
            }}
          >
            {t("Restore defaults")}
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={panel === "help"}
        onClose={closePanel}
        title={t("Less searching. Better patient flow.")}
        description={t("Your hospital operations workspace, at a glance.")}
      >
        <div className="space-y-5">
          {[
            {
              icon: Map,
              title: "Find every asset",
              text: "Open the live facility map to inspect wards, reader locations, and available equipment.",
            },
            {
              icon: BrainCircuit,
              title: "Anticipate a shortage",
              text: "Review forecasts based on patient occupancy and turn recommendations into workforce tasks.",
            },
            {
              icon: Smartphone,
              title: "Coordinate the response",
              text: "Use the porter phone to accept a task and verify arrival. The dashboard updates with the result.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <span className="metric-icon shrink-0">
                <Icon size={17} />
              </span>
              <div>
                <h3 className="text-sm font-medium">{t(title)}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {t(text)}
                </p>
              </div>
            </div>
          ))}
          <div className="rounded-lg bg-primary-soft p-4 text-xs leading-relaxed text-neutral-600">
            {t(
              "This is a demonstration environment. RFID readers, ADT updates, network latency, and the patient surge are simulated. No patient-identifiable information is used.",
            )}
          </div>
          <Button
            disabled={busy || !summary}
            onClick={() => {
              closePanel();
              void playStory();
            }}
          >
            <Play size={14} />
            {t("Run the guided demonstration")}
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={panel === "porter"}
        onClose={closePanel}
        title={t("Porter workspace")}
        description={t("Accept a dispatch and verify equipment arrival.")}
        sheet
        className="porter-dialog"
      >
        <PorterPhone
          showDashboardLink={false}
          className="w-full min-h-[620px] rounded-2xl border border-neutral-800 shadow-sm"
        />
      </Dialog>
    </div>
  );
}
