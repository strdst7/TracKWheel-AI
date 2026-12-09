"use client";

import { create } from "zustand";

export type WorkspacePanel =
  "search" | "notifications" | "appearance" | "help" | "porter" | null;
export type DisplayDensity = "comfortable" | "compact";

interface WorkspaceState {
  panel: WorkspacePanel;
  density: DisplayDensity;
  highContrast: boolean;
  openPanel: (panel: WorkspacePanel) => void;
  closePanel: () => void;
  setDensity: (density: DisplayDensity) => void;
  setHighContrast: (highContrast: boolean) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  panel: null,
  density: "comfortable",
  highContrast: false,
  openPanel: (panel) => set({ panel }),
  closePanel: () => set({ panel: null }),
  setDensity: (density) => set({ density }),
  setHighContrast: (highContrast) => set({ highContrast }),
}));
