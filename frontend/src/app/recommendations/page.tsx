import { Sparkles } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Card, CardBody } from "@/components/ui/card";

export default function RecommendationsPage() {
  return (
    <>
      <PageHeader
        eyebrow="AI planning"
        title="Recommendations"
        description="Redistribution plans will appear here once risk can name a shortage before it happens."
      />
      <Card>
        <CardBody className="flex flex-col items-center gap-2 pt-5 pb-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
            <Sparkles className="size-5" />
          </span>
          <p className="text-sm font-semibold text-ink">No recommendations yet</p>
          <p className="max-w-md text-[12px] leading-relaxed text-ink-muted">
            The recommendation engine arrives in Phase 3. Phase 1 tracks wheelchair availability only.
          </p>
        </CardBody>
      </Card>
    </>
  );
}
