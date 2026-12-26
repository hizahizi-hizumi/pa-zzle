import type { CSSProperties } from "react";

import type { ShikakuRoomKind } from "@/games/shikaku/puzzle/rooms";

export const floorPlanColors = {
  paper: "#e4eefa",
  furniture: "#fffefb",
  /** 家具の輪郭と、戸の開く跡。 */
  "thin-line": "color-mix(in oklab, var(--play-line-color) 55%, white)",
  "window-lit": "#ffd873",
  light: "#ffcf6b",
  dusk: "#14253a",
  "violated-line": "color-mix(in oklab, var(--play-wrong) 45%, white)",
  "draft-face": "#ffffff",
  "draft-wall": "color-mix(in oklab, var(--play-own-color) 80%, white)",
} as const;

// 明るさをそろえ、色みで隣の部屋と見分ける。
export const floorColors: Record<ShikakuRoomKind, string> = {
  dining: "oklch(0.945 0.032 82)",
  bath: "oklch(0.945 0.034 185)",
  bedroom: "oklch(0.945 0.04 305)",
  tatami: "oklch(0.945 0.036 118)",
  kitchen: "oklch(0.93 0.008 90)",
  sunroom: "oklch(0.945 0.045 160)",
};

export const floorPlanColorStyle = Object.fromEntries(
  Object.entries(floorPlanColors).map(([name, color]) => [
    `--floor-plan-${name}`,
    color,
  ]),
) as CSSProperties;
