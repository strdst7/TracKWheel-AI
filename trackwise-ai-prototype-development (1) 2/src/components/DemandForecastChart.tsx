"use client";

import { useId } from "react";
import type { ZonePredictionResult } from "@/lib/ai-engine";
import { useLanguage } from "@/lib/i18n";

export function DemandForecastChart({
  prediction,
}: {
  prediction: ZonePredictionResult;
}) {
  const { t } = useLanguage();
  const id = useId().replace(/:/g, "");
  const series = prediction.hourlyForecast;
  if (!series.length) return null;
  const width = 600,
    height = 192,
    left = 30,
    top = 18,
    right = 22,
    bottom = 28;
  const max = Math.max(
    4,
    Math.ceil(
      Math.max(
        ...series.map((point) =>
          Math.max(point.projectedDemand, point.capacity),
        ),
      ) / 4,
    ) * 4,
  );
  const plotH = height - top - bottom;
  const x = (index: number) =>
    left + (index / Math.max(1, series.length - 1)) * (width - left - right);
  const y = (value: number) => top + (1 - value / max) * plotH;
  const demandPath = series
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.projectedDemand)}`,
    )
    .join(" ");
  const capacityPath = series
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.capacity)}`,
    )
    .join(" ");
  const color = prediction.predictedShortage > 0 ? "#d76472" : "#6280db";
  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Six-hour equipment forecast for ${prediction.location}`}
      >
        <title>
          {prediction.location}: forecast demand versus available and returning
          capacity
        </title>
        <desc>
          {series
            .map(
              (point) =>
                `${point.hour}: demand ${point.projectedDemand}, capacity ${point.capacity}`,
            )
            .join(". ")}
        </desc>
        <defs>
          <linearGradient id={`forecast-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity=".17" />
            <stop offset="100%" stopColor={color} stopOpacity=".015" />
          </linearGradient>
        </defs>
        {Array.from({ length: 5 }, (_, index) => {
          const value = (max / 4) * index;
          return (
            <g key={index}>
              <line
                x1={left}
                y1={y(value)}
                x2={width - right}
                y2={y(value)}
                stroke="#eaf0f7"
                strokeDasharray="3 4"
              />
              <text
                x={left - 9}
                y={y(value) + 3}
                textAnchor="end"
                fill="#93a2b6"
                fontSize="8"
              >
                {value}
              </text>
            </g>
          );
        })}
        <path
          d={`${demandPath} L ${x(series.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`}
          fill={`url(#forecast-${id})`}
        />
        <path
          d={capacityPath}
          fill="none"
          stroke="#69a88e"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <path
          d={demandPath}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {series.map((point, index) => (
          <g key={point.hour}>
            <circle
              cx={x(index)}
              cy={y(point.projectedDemand)}
              r="3"
              fill="white"
              stroke={color}
              strokeWidth="1.6"
            >
              <title>
                {point.hour}: {point.projectedDemand} needed / {point.capacity}{" "}
                capacity
              </title>
            </circle>
            <text
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              fontSize="9"
              fill="#8a9bb0"
            >
              {point.hour}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-5 text-[10px] text-neutral-500">
        <span className="flex items-center gap-1.5">
          <i className="h-0.5 w-3 rounded" style={{ background: color }} />
          {t("Forecast demand")}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="w-3 border-t-2 border-dashed border-[#69a88e]" />
          {t("Available + returning")}
        </span>
      </div>
    </div>
  );
}
