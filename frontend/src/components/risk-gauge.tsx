import { cn } from "@/lib/utils";

export function RiskGauge({
  score,
  size = 168,
  thickness = 12,
  label = "Risk",
  children,
}: {
  score: number;
  size?: number;
  thickness?: number;
  label?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const dash = (clamped / 100) * circumference;
  const color = clamped >= 70 ? "#dc2626" : clamped >= 35 ? "#f59e0b" : "#22c55e";

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${label} ${clamped.toFixed(0)} percent`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#eef0f3"
          strokeWidth={thickness}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          style={{ transition: "stroke-dasharray 700ms cubic-bezier(0.22,1,0.36,1), stroke 400ms" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("num text-[2rem] leading-none font-semibold")} style={{ color }}>
          {clamped.toFixed(0)}
          <span className="text-base">%</span>
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-widest text-ink-muted uppercase">{label}</span>
        {children}
      </div>
    </div>
  );
}
