"use client";

import { create } from "zustand";

import { api, wsUrl } from "@/lib/api";
import { CATEGORY, computeState, seedDemoState, TECHNICIANS } from "@/lib/domain";
import type { DashboardState, Mode, NetworkTelemetry, OpsEvent, Recommendation, Task, TaskStatus } from "@/lib/types";

const NETWORKS: Record<string, Partial<NetworkTelemetry>> = {
  "5g": { label: "Private 5G SA slice", latency_ms: 11, p95_ms: 14.2, jitter_ms: 2.4, packet_loss: 0.0004, bandwidth_mbps: 870, edge_node: "AGH-EDGE-01 (on-prem MEC)", reliability: 0.9993 },
  "4g": { label: "Commercial LTE", latency_ms: 47, p95_ms: 68.4, jitter_ms: 14, packet_loss: 0.011, bandwidth_mbps: 92, edge_node: "Cloud region ap-southeast-1", reliability: 0.9812 },
  wifi: { label: "Hospital Wi-Fi 6", latency_ms: 26, p95_ms: 41.8, jitter_ms: 19, packet_loss: 0.028, bandwidth_mbps: 310, edge_node: "AGH-EDGE-01 (on-prem MEC)", reliability: 0.972 },
};

const uid = () => Math.random().toString(36).slice(2, 10);
const stamp = () => new Date().toISOString();

function event(kind: OpsEvent["kind"], message: string, extra: Partial<OpsEvent> = {}): OpsEvent {
  return {
    id: `evt-${uid()}`,
    kind,
    message,
    location_id: null,
    category_id: null,
    asset_code: null,
    actor: null,
    latency_ms: 9 + Math.round(Math.random() * 8),
    network_profile: "5g",
    payload: {},
    created_at: stamp(),
    ...extra,
  };
}

function withEvents(state: DashboardState, entries: OpsEvent[]): DashboardState {
  return { ...state, events: [...entries, ...state.events].slice(0, 40) };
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
      set({ mode: "live", state, connected: true, lastError: null });
      if (!socket) {
        socket = new WebSocket(wsUrl());
        socket.onopen = () => set({ connected: true });
        socket.onmessage = (message) => {
          try {
            const payload = JSON.parse(message.data as string);
            if (payload.type === "state" && payload.data) {
              const next = payload.notice && payload.notice !== "connected" ? payload.notice : get().notice;
              set({ state: payload.data as DashboardState, notice: next, connected: true });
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
      set({ mode: "demo", state: seedDemoState(), connected: false, lastError: "API offline — local engine" });
    }
  },

  refresh: async () => {
    if (get().mode === "live") {
      try {
        set({ state: await api.state() });
      } catch {
        set({ lastError: "Lost backend — switched to local engine", mode: "demo", state: seedDemoState() });
      }
    }
  },

  triggerSurge: async () => {
    const current = get().state;
    if (!current) return;
    set({ busy: "surge" });
    try {
      if (get().mode === "live") {
        set({ state: await api.surge("ward-b", 30), notice: "Demand spike detected in Ward B — AI recomputed risk" });
      } else {
        const surged: DashboardState = {
          ...current,
          surges: [{ location_id: "ward-b", label: "Patient surge — Ward B", arrivals_2h: 30 }],
          inventory: current.inventory.map((item) =>
            item.location_id === "ward-b"
              ? { ...item, last_2h_consumption: item.last_2h_consumption + 15, last_scan_at: stamp() }
              : item,
          ),
        };
        const next = withEvents(surged, [
          event("system", "Surge signal received: 30 arrivals expected in Ward B over 2h", {
            location_id: "ward-b",
            payload: { arrivals_2h: 30, source: "adt-feed" },
          }),
        ]);
        set({ state: computeState(next), notice: "Demand spike detected in Ward B — AI recomputed 24 risk cells" });
      }
    } finally {
      set({ busy: null });
    }
  },

  resetScenario: async () => {
    set({ busy: "reset" });
    try {
      if (get().mode === "live") {
        set({ state: await api.reset(), notice: "Scenario reset — baseline restored" });
      } else {
        set({ state: seedDemoState(), notice: "Scenario reset — baseline restored" });
      }
    } finally {
      set({ busy: null });
    }
  },

  createTask: async (recommendationId: string) => {
    const current = get().state;
    if (!current) return;
    set({ busy: recommendationId });
    try {
      if (get().mode === "live") {
        await api.createTask(recommendationId, TECHNICIANS[0]);
        set({ state: await api.state(), notice: "Task dispatched to Nur Aisyah Rahman" });
      } else {
        const rec = current.recommendations.find((r) => r.id === recommendationId);
        if (!rec) return;
        const task: Task = {
          id: `tsk-${uid()}`,
          title: rec.title,
          description: rec.description,
          status: "assigned",
          priority: rec.priority,
          category_id: rec.category_id,
          quantity: rec.quantity,
          from_location_id: rec.donor_location_id,
          from_location_name: rec.donor_location_name,
          to_location_id: rec.target_location_id,
          to_location_name: rec.target_location_name,
          assigned_to: TECHNICIANS[0],
          assigned_role: "Logistics Technician",
          created_at: stamp(),
          assigned_at: stamp(),
          accepted_at: null,
          completed_at: null,
          eta_minutes: rec.handling_minutes + 4,
          sla_minutes: 20,
          recommendation_id: rec.id,
        };
        const recommendations: Recommendation[] = current.recommendations.map((r) =>
          r.id === rec.id ? { ...r, status: "accepted", task_id: task.id } : r,
        );
        const next = withEvents(
          { ...current, tasks: [task, ...current.tasks], recommendations },
          [
            event("task", `Task dispatched to ${task.assigned_to}: ${task.title}`, {
              location_id: task.to_location_id,
              category_id: task.category_id,
              actor: "TrackWise AI",
              payload: { task_id: task.id },
            }),
          ],
        );
        set({ state: computeState(next), notice: `Task dispatched to ${task.assigned_to}` });
      }
    } finally {
      set({ busy: null });
    }
  },

  advanceTask: async (taskId: string, status: TaskStatus) => {
    const current = get().state;
    if (!current) return;
    set({ busy: taskId });
    try {
      if (get().mode === "live") {
        await api.patchTask(taskId, status);
        set({ state: await api.state(), notice: `Task ${status}` });
      } else {
        const task = current.tasks.find((t) => t.id === taskId);
        if (!task) return;
        const when = stamp();
        const updated: Task = {
          ...task,
          status,
          accepted_at: status === "accepted" ? when : task.accepted_at,
          completed_at: status === "completed" ? when : task.completed_at,
        };

        let inventory = current.inventory;
        let recommendations = current.recommendations;
        const entries: OpsEvent[] = [];

        if (status === "completed") {
          const cat = CATEGORY[task.category_id];
          inventory = current.inventory.map((item) => {
            if (item.category_id !== task.category_id) return item;
            if (item.location_id === task.from_location_id) {
              return { ...item, available: Math.max(0, item.available - task.quantity), total: Math.max(0, item.total - task.quantity), updated_at: when };
            }
            if (item.location_id === task.to_location_id) {
              return { ...item, available: item.available + task.quantity, total: item.total + task.quantity, last_scan_at: when, updated_at: when, last_2h_consumption: Math.max(item.last_2h_consumption, task.quantity) };
            }
            return item;
          });
          recommendations = current.recommendations.map((r) =>
            r.id === task.recommendation_id ? { ...r, status: "completed" as const } : r,
          );
          entries.push(
            event("transfer", `RFID confirmed movement: ${task.quantity} ${cat.name.toLowerCase()} ${task.from_location_name} → ${task.to_location_name}`, {
              location_id: task.to_location_id,
              category_id: task.category_id,
              actor: task.assigned_to,
              latency_ms: 18.4,
            }),
          );
        }

        entries.push(
          event("task", status === "accepted" ? `${task.assigned_to} is en route with ${task.quantity} ${CATEGORY[task.category_id].name.toLowerCase()}` : `Transfer completed: ${task.quantity} ${CATEGORY[task.category_id].name.toLowerCase()} now at ${task.to_location_name}`, {
            location_id: task.to_location_id,
            category_id: task.category_id,
            actor: task.assigned_to,
            payload: { task_id: task.id, status },
          }),
        );

        const next = withEvents(
          {
            ...current,
            tasks: current.tasks.map((t) => (t.id === taskId ? updated : t)),
            inventory,
            recommendations,
          },
          entries,
        );
        set({ state: computeState(next), notice: `${task.title} — ${status}` });
      }
    } finally {
      set({ busy: null });
    }
  },

  simulateScan: async (categoryId: string, locationId: string) => {
    const current = get().state;
    if (!current) return;
    try {
      if (get().mode === "live") {
        set({ state: await api.scan(locationId, categoryId) });
      } else {
        const item = current.inventory.find((i) => i.location_id === locationId && i.category_id === categoryId);
        if (!item) return;
        const inventory = current.inventory.map((i) =>
          i.location_id === locationId && i.category_id === categoryId
            ? { ...i, available: Math.max(0, i.available - 1), last_2h_consumption: i.last_2h_consumption + 1, last_scan_at: stamp() }
            : i,
        );
        const next = withEvents({ ...current, inventory }, [
          event("rfid", `RFID checkout: 1 ${item.unit} of ${item.category_name} in ${item.location_name}`, {
            location_id: locationId,
            category_id: categoryId,
          }),
        ]);
        set({ state: computeState(next), notice: `${item.location_name}: ${item.category_name} scanned` });
      }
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
