import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function pct(value: number, digits = 0) {
  return `${value.toFixed(digits)}%`;
}

export function timeAgo(iso: string) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function bandTone(band: string) {
  if (band === "critical") return "text-critical";
  if (band === "at_risk") return "text-warn";
  return "text-healthy";
}

export function bandBg(band: string) {
  if (band === "critical") return "bg-critical";
  if (band === "at_risk") return "bg-warn";
  return "bg-healthy";
}

export function bandLabel(band: string) {
  if (band === "critical") return "Critical";
  if (band === "at_risk") return "At risk";
  return "Healthy";
}
