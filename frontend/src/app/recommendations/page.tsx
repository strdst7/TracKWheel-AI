"use client";

import { Sparkles } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { RecommendationCard } from "@/components/recommendation-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { useOps } from "@/store/ops";

const HISTORY_TONE: Record<string, "healthy" | "brand" | "warn" | "neutral"> = {
  completed: "healthy",
  accepted: "brand",
  dismissed: "neutral",
  open: "warn",
};

export default function RecommendationsPage() {
  const { state, mode, busy, createTask } = useOps();
  if (!state) return null;

  // Read-only view: every number comes from the pushed snapshot. Offline mode
  // replays the cached snapshot and is labelled; no mutation control is rendered.
  const history = state.history?.slice(0, 3) ?? [];

  return (
    <>
      <PageHeader
        eyebrow="AI planning"
        title="Recommendations"
        description="Safe redistribution plans with projected impact on both zones."
      />

      {mode === "offline" ? (
        <p className="mb-3 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-[11px] text-ink-soft">
          Offline snapshot — reconnect the API to refresh
        </p>
      ) : null}

      {state.recommendations.length > 0 ? (
        <div className="space-y-3">
          {state.recommendations.map((rec) => (
            <RecommendationCard
              key={rec.id}
              rec={rec}
              busy={busy === rec.id}
              onDispatch={createTask}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardBody className="flex flex-col items-center gap-2 pt-5 pb-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
              <Sparkles className="size-5" />
            </span>
            <p className="text-sm font-semibold text-ink">No open recommendations</p>
            <p className="max-w-md text-[12px] leading-relaxed text-ink-muted">
              Plans appear here when a zone&apos;s risk crosses the alert threshold. Trigger the Ward B
              surge to see the AI plan a transfer.
            </p>
          </CardBody>
        </Card>
      )}

      {history.length > 0 ? (
        <Card className="mt-4">
          <CardHeader title="Recently actioned" subtitle="Closed plans from the audit trail" />
          <CardBody className="space-y-2">
            {history.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3 py-2"
              >
                <p className="truncate text-[12px] text-ink-soft">{rec.title}</p>
                <Badge tone={HISTORY_TONE[rec.status] ?? "neutral"}>{rec.status}</Badge>
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}
    </>
  );
}
