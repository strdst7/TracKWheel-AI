import type { Asset, DashboardState, NetworkTelemetry, Task, TaskStatus } from "./types";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export function wsUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  return API_BASE.replace(/^http/, "ws") + "/ws";
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 4000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`${response.status} ${detail.slice(0, 160)}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  state: () => request<DashboardState>("/api/facility"),
  assets: (query = "") => request<Asset[]>(`/api/assets${query}`),
  surge: (locationId = "ward-b", arrivals = 30) =>
    request<DashboardState>("/api/demo/surge", {
      method: "POST",
      body: JSON.stringify({ location_id: locationId, arrivals_2h: arrivals, label: "Patient surge — Ward B" }),
    }),
  reset: () => request<DashboardState>("/api/demo/reset", { method: "POST" }),
  network: (profile: string) =>
    request<NetworkTelemetry>(`/api/demo/network/${profile}`, { method: "POST" }),
  createTask: (recommendationId: string, assignedTo?: string) =>
    request<Task>("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        recommendation_id: recommendationId,
        ...(assignedTo ? { assigned_to: assignedTo } : {}),
      }),
    }),
  patchTask: (id: string, status: TaskStatus) =>
    request<Task>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  scan: (locationId: string, categoryId: string, direction: "consume" | "return" = "consume") =>
    request<DashboardState>("/api/events/scan", {
      method: "POST",
      body: JSON.stringify({ kind: "rfid", location_id: locationId, category_id: categoryId, direction }),
    }),
};
