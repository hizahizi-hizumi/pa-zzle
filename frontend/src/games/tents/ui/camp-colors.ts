import type { CSSProperties } from "react";

import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

export const campColors = {
  ground: tentsGroundDesign.groundColor,
  meadow: "#84a55a",
  "grass-blade": "#2f6421",
  canopy: "#174f31",
  trunk: "#76502f",
  tent: "#f58a2c",
  "tent-door": "#6a300f",
  "violated-shade": "#5e120c",
  press: "rgb(67 55 31 / 0.17)",
  evening: "#ecdab8",
  "evening-light": "#e8873a",
  nightfall: "#5c4a6a",
  twilight: "#c9d1e8",
  night: "#3c4a96",
  glow: "#ffb548",
  "lit-tent": "#f07f14",
  lamp: "#fff0b0",
  rope: "#d9c79a",
} as const;

/** 灯りがそろった後の、盤面に重ねる夜の濃さ。 */
export const FINAL_NIGHT_OPACITY = 0.1;

export const campColorStyle = Object.fromEntries(
  Object.entries(campColors).map(([name, color]) => [`--camp-${name}`, color]),
) as CSSProperties;
