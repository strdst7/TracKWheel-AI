"use client";

import { useLanguage } from "@/lib/i18n";

interface RiskGaugeProps {
  score: number;
  label?: string;
  sublabel?: string;
  size?: "sm" | "md" | "lg";
}

export function getStatusColor(score: number) {
  if (score >= 75)
    return {
      hex: "#d54e5b",
      text: "text-danger",
      bg: "bg-danger-soft",
      border: "border-red-200",
      badge: "bg-danger-soft text-danger",
      state: "Critical",
    };
  if (score >= 40)
    return {
      hex: "#dda13c",
      text: "text-warning",
      bg: "bg-warning-soft",
      border: "border-amber-200",
      badge: "bg-warning-soft text-warning",
      state: "At risk",
    };
  return {
    hex: "#37a280",
    text: "text-success",
    bg: "bg-success-soft",
    border: "border-emerald-200",
    badge: "bg-success-soft text-success",
    state: "Healthy",
  };
}

export function RiskGauge({
  score,
  label,
  sublabel,
  size = "md",
}: RiskGaugeProps) {
  const { t } = useLanguage();
  const value = Math.max(0, Math.min(100, score));
  const status = getStatusColor(value);
  const width = size === "lg" ? 166 : size === "sm" ? 96 : 132;
  const stroke = size === "lg" ? 11 : size === "sm" ? 7 : 9;
  const radius = (width - stroke) / 2;
  const arc = Math.PI * radius;
  const path = `M ${stroke / 2} ${width / 2} A ${radius} ${radius} 0 0 1 ${width - stroke / 2} ${width / 2}`;
  return (
    <div
      className="flex flex-col items-center"
      role="img"
      aria-label={`${label || "Zone"}: ${value}% risk, ${t(status.state)}`}
    >
      <div
        className="relative flex items-end justify-center"
        style={{ width, height: width / 2 + 10 }}
      >
        <svg
          width={width}
          height={width / 2 + 8}
          viewBox={`0 0 ${width} ${width / 2 + 8}`}
          aria-hidden="true"
          className="overflow-visible"
        >
          <path
            d={path}
            fill="none"
            stroke="#e9eef6"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          <path
            d={path}
            fill="none"
            stroke={status.hex}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={arc}
            strokeDashoffset={arc * (1 - value / 100)}
            className="transition-all duration-500"
          />
        </svg>
        <span
          className={`absolute bottom-1 font-semibold tracking-tight text-foreground tabular-nums ${size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl"}`}
        >
          {value}
          <span className="ml-0.5 text-[12px] font-normal text-neutral-400">
            %
          </span>
        </span>
      </div>
      <span className={`badge mt-1 ${status.badge}`}>
        <span className="status-dot" />
        {t(status.state)}
      </span>
      {label && (
        <p className="mt-2 text-[11px] font-medium text-foreground">{label}</p>
      )}
      {sublabel && (
        <p className="mt-0.5 text-center text-[10px] text-muted">{sublabel}</p>
      )}
    </div>
  );
}
