import type { BrickColor } from "./types";

// Fallback color palette (Rebrickable color IDs to hex and names), used by
// catalog.svelte.ts when colors.json cannot be fetched.
export const COLORS: Record<number, BrickColor> = {
  11: { id: 11, name: "Purple / Medium Violet", hex: "#8a3399" },
  0: { id: 0, name: "Black", hex: "#1b1b1b" },
  86: { id: 86, name: "Light Bluish Gray", hex: "#a0a5a9" },
  15: { id: 15, name: "White", hex: "#f2f3f2" },
  1: { id: 1, name: "Blue", hex: "#0055a5" },
  182: { id: 182, name: "Trans-Neon Green", hex: "#39ff14" },
  4: { id: 4, name: "Red", hex: "#c91a09" },
  70: { id: 70, name: "Reddish Brown", hex: "#5c4033" },
  14: { id: 14, name: "Yellow", hex: "#f5cd2f" },
};
