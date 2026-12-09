"use client";

import { create } from "zustand";

import { api, wsUrl } from "@/lib/api";
import type { DashboardState, Mode, NetworkTelemetry, TaskStatus } from "@/lib/types";

const NETWORKS: Record<string, Partial<NetworkTelemetry>> = {
  "5g": { label: "Private 5G SA slice", latency_ms: 11, p95_ms: 14.2, jitter_ms: 2.4, packet_loss: 0.0004, bandwidth_mbps: 870, edge_node: "AGH-EDGE-01 (on-prem MEC)", reliability: 0.9993 },
  "4g": { label: "Commercial LTE", latency_ms: 47, p95_ms: 68.4, jitter_ms: 14, packet_loss: 0.011, bandwidth_mbps: 92, edge_node: "Cloud region ap-southeast-1", reliability: 0.9812 },
  wifi: { label: "Hospital Wi-Fi 6", latency_ms: 26, p95_ms: 41.8, jitter_ms: 19, packet_loss: 0.028, bandwidth_mbps: 310, edge_node: "AGH-EDGE-01 (on-prem MEC)", reliability: 0.972 },
};

const CACHE_KEY = "trackwise:last-state";

const stamp = () => new Date().toISOString();

/** Persist the last live snapshot so offline mode can replay it honestly. */
function cacheSnapshot(state: DashboardState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    /* private mode or a full quota: offline mode simply has no snapshot */
  }
}

function readCachedSnapshot(): DashboardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as DashboardState) : null;
  } catch {
    return null;
  }
}

/** Shared offline switch: replay the cache read-only, never invent numbers. */
function offlineSnapshot(): { mode: Mode; state: DashboardState | null; connected: boolean; lastError: string } {
  const last = readCachedSnapshot();
  return {
    mode: "offline",
    state: last,
    connected: false,
    lastError: last ? "API offline - showing the last snapshot" : "API offline - no snapshot yet",
  };
}

interface OpsStore {
  mode: Mode;
  state: DashboardState | null;
  connected: boolean;
  busy: string | null;
  notice: string | null;
  lastError: string | null;
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  triggerSurge: () => Promise<void>;
  resetScenario: () => Promise<void>;
  createTask: (recommendationId: string) => Promise<void>;
  advanceTask: (taskId: string, status: TaskStatus) => Promise<void>;
  simulateScan: (categoryId: string, locationId: string) => Promise<void>;
  setProfile: (profile: string) => Promise<void>;
  dismissNotice: () => void;
}

let socket: WebSocket | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;
let poll: ReturnType<typeof setInterval> | null = null;

export const useOps = create<OpsStore>()((set, get) => ({
  mode: "live",
  state: null,
  connected: false,
  busy: null,
  notice: null,
  lastError: null,

  init: async () => {
    if (get().state) return;
    try {
      const state = await api.state();
      cacheSnapshot(state);
      set({ mode: "live", state, connected: true, lastError: null });
      if (!socket) {
        socket = new WebSocket(wsUrl());
        socket.onopen = () => set({ connected: true });
        socket.onmessage = (message) => {
          try {
            const payload = JSON.parse(message.data as string);
            if (payload.type === "state" && payload.data) {
              const next = payload.notice && payload.notice !== "connected" ? payload.notice : get().notice;
              const data = payload.data as DashboardState;
              cacheSnapshot(data);
              set({ state: data, notice: next, connected: true });
            }
          } catch {
            /* ignore malformed frames */
          }
        };
        socket.onerror = () => {
          set({ connected: false });
        };
        socket.onclose = () => {
          set({ connected: false });
          socket = null;
          if (retry) clearTimeout(retry);
          retry = setTimeout(() => void get().init(), 4000);
        };
      }
      // Polling fallback: if the socket cannot be established (proxy, LTE handset,
      // restricted network) the dashboard still tracks the facility every few seconds.
      if (!poll) {
        poll = setInterval(() => {
          if (!socket || socket.readyState !== WebSocket.OPEN) void get().refresh();
        }, 5000);
      }
    } catch {
      set(offlineSnapshot());
    }
  },

  refresh: async () => {
    if (get().mode === "live") {
      try {
        const state = await api.state();
        cacheSnapshot(state);
        set({ state });
      } catch {
        set(offlineSnapshot());
      }
    }
  },

  triggerSurge: async () => {
    if (get().mode !== "live") {
      set({ notice: "Offline snapshot - reconnect to act" });
      return;
    }
    set({ busy: "surge" });
    try {
      const state = await api.surge("ward-b", 30);
      cacheSnapshot(state);
      set({ state, notice: "Demand spike detected in Ward B - AI recomputed risk" });
    } finally {
      set({ busy: null });
    }
  },

  resetScenario: async () => {
    if (get().mode !== "live") {
      set({ notice: "Offline snapshot - reconnect to act" });
      return;
    }
    set({ busy: "reset" });
    try {
      const state = await api.reset();
      cacheSnapshot(state);
      set({ state, notice: "Scenario reset - baseline restored" });
    } finally {
      set({ busy: null });
    }
  },

  createTask: async (recommendationId: string) => {
    if (get().mode !== "live") {
      set({ notice: "Offline snapshot - reconnect to act" });
      return;
    }
    set({ busy: recommendationId });
    try {
      await api.createTask(recommendationId);
      const state = await api.state();
      cacheSnapshot(state);
      set({ state, notice: "Task dispatched to the logistics team" });
    } finally {
      set({ busy: null });
    }
  },

  advanceTask: async (taskId: string, status: TaskStatus) => {
    if (get().mode !== "live") {
      set({ notice: "Offline snapshot - reconnect to act" });
      return;
    }
    set({ busy: taskId });
    try {
      await api.patchTask(taskId, status);
      const state = await api.state();
      cacheSnapshot(state);
      set({ state, notice: `Task ${status}` });
    } finally {
      set({ busy: null });
    }
  },

  simulateScan: async (categoryId: string, locationId: string) => {
    if (get().mode !== "live") {
      set({ notice: "Offline snapshot - reconnect to act" });
      return;
    }
    try {
      const state = await api.scan(locationId, categoryId);
      cacheSnapshot(state);
      set({ state });
    } catch {
      set({ lastError: "Scan rejected by backend" });
    }
  },

  setProfile: async (profile: string) => {
    const current = get().state;
    if (!current) return;
    const patch = NETWORKS[profile] ?? NETWORKS["5g"];
    if (get().mode === "live") {
      try {
        const telemetry = await api.network(profile);
        set({ state: { ...current, telemetry } });
        return;
      } catch {
        /* fall through to local */
      }
    }
    set({
      state: {
        ...current,
        telemetry: { ...current.telemetry, ...patch, profile, last_sync_at: stamp() },
      },
      notice: `Radio profile switched to ${patch.label}`,
    });
  },

  dismissNotice: () => set({ notice: null }),
}));
