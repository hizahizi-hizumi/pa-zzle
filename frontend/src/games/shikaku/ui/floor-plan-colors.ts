import type { CSSProperties } from "react";

import type { ShikakuRoomKind } from "@/games/shikaku/puzzle/rooms";

export const floorPlanColors = {
  ground: "#c9d6e2",
  paper: "#f6f3ea",
  blueprint: "#25527f",
  "blueprint-fine-line": "#31608d",
  "blueprint-line": "#86b0d6",
  "blueprint-clue": "#f1f8ff",
  wall: "#22303f",
  door: "#cf9354",
  window: "#a5dcf5",
  "window-lit": "#ffd873",
  light: "#ffcf6b",
  dusk: "#14253a",
  "clue-plate": "#fffdf6",
  "room-clue": "#1d2a38",
  "violated-face": "#c93226",
  "violated-hatch": "#93190f",
  "violated-line": "#ffd9d3",
  "violated-clue": "#ffffff",
  "draft-line": "#ffffff",
  "draft-edge": "#12304f",
  "count-tag": "#12304f",
  "count-text": "#ffffff",
} as const;

export type FloorPlanColorName = keyof typeof floorPlanColors;

export type FloorColors = {
  face: string;
  pattern: string;
  /** マスの区切り。何マスの部屋かを数え直せるようにする。 */
  seam: string;
};

/** 赤は決まりに反した四角にだけ使う。 */
export const floorColors: Record<ShikakuRoomKind, FloorColors> = {
  0: { face: "#e3b375", pattern: "#d6a263", seam: "#bd8746" },
  1: { face: "#aed6e8", pattern: "#c4e2ef", seam: "#82b9d2" },
  2: { face: "#cfbfe6", pattern: "#bfaddd", seam: "#a891cd" },
  3: { face: "#cdd694", pattern: "#bfca80", seam: "#a5b163" },
  4: { face: "#efe9dd", pattern: "#e2d9c8", seam: "#c9bca2" },
  5: { face: "#98d0c2", pattern: "#86c3b4", seam: "#66a998" },
};

export const floorPlanColorStyle = Object.fromEntries(
  Object.entries(floorPlanColors).map(([name, color]) => [
    `--floor-plan-${name}`,
    color,
  ]),
) as CSSProperties;
