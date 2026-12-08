import { Building2 } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Card, CardBody } from "@/components/ui/card";

export default function DigitalTwinPage() {
  return (
    <>
      <PageHeader
        eyebrow="Facility replica"
        title="Digital twin"
        description="A live map of the hospital floor, fed by the same state projection as the dashboard."
      />
      <Card>
        <CardBody className="flex flex-col items-center gap-2 pt-5 pb-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-ink-muted">
            <Building2 className="size-5" />
          </span>
          <p className="text-sm font-semibold text-ink">Twin view arrives in Phase 5</p>
          <p className="max-w-md text-[12px] leading-relaxed text-ink-muted">
            Ward A, Ward B, Ward C and the Emergency Department will be drawn as one live facility map.
          </p>
        </CardBody>
      </Card>
    </>
  );
}
