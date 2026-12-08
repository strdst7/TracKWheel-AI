import { ClipboardList } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Card, CardBody } from "@/components/ui/card";

export default function TasksPage() {
  return (
    <>
      <PageHeader
        eyebrow="Workforce coordination"
        title="Workforce"
        description="The dispatch board for the staff who move equipment between zones."
      />
      <Card>
        <CardBody className="flex flex-col items-center gap-2 pt-5 pb-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
            <ClipboardList className="size-5" />
          </span>
          <p className="text-sm font-semibold text-ink">No workforce tasks yet</p>
          <p className="max-w-md text-[12px] leading-relaxed text-ink-muted">
            Task lifecycle and assignment arrive in Phase 4.
          </p>
        </CardBody>
      </Card>
    </>
  );
}
