import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
  {
    variants: {
      tone: {
        neutral: "border-line bg-white text-ink-soft",
        healthy: "border-green-200 bg-healthy-soft text-green-700",
        warn: "border-amber-200 bg-warn-soft text-amber-700",
        critical: "border-red-200 bg-critical-soft text-critical",
        brand: "border-blue-200 bg-brand-soft text-brand",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export function RiskBadge({ band, score }: { band: string; score?: number }) {
  const tone = band === "critical" ? "critical" : band === "at_risk" ? "warn" : "healthy";
  const label = band === "critical" ? "Critical" : band === "at_risk" ? "At risk" : "Healthy";
  return (
    <Badge tone={tone}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          band === "critical" ? "bg-critical" : band === "at_risk" ? "bg-warn" : "bg-healthy",
        )}
      />
      {label}
      {typeof score === "number" ? <span className="num normal-case">{score.toFixed(0)}%</span> : null}
    </Badge>
  );
}
