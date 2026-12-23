import type { CSSProperties } from "react";
import type { World } from "@/games/nurikabe/ui/prototype/world";

export type WallWorld = Exclude<World, "now">;

function noise(color: string, frequency: string, octaves = 2): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${color} 0 0 0 1.3 -.55'/></filter><rect width='600' height='600' filter='url(#n)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** 盤の外の地。 */
export const wallGrounds: Record<
  WallWorld,
  { backgroundColor: string; backgroundImage: string }
> = {
  plaster: {
    backgroundColor: "#ece2cf",
    backgroundImage: noise("0.55 0 0 0 0 0.42 0 0 0 0 0.25", "0.006 0.25"),
  },
  rooms: {
    backgroundColor: "#dfe5e0",
    backgroundImage: noise("0.35 0 0 0 0 0.42 0 0 0 0 0.36", "0.5"),
  },
  yard: {
    backgroundColor: "#e0e5cf",
    backgroundImage: noise("0.35 0 0 0 0 0.45 0 0 0 0 0.2", "0.4"),
  },
  kura: {
    backgroundColor: "#dde4ec",
    backgroundImage: noise("1 0 0 0 0 1 0 0 0 0 1", "0.006 0.02"),
  },
  paint: {
    backgroundColor: "#dcebf2",
    backgroundImage: noise("1 0 0 0 0 1 0 0 0 0 1", "0.006 0.02"),
  },
};

function vars(values: Record<string, string>): CSSProperties {
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      `--nurikabe-${name}`,
      value,
    ]),
  ) as CSSProperties;
}

/** 盤面の動き（塗る覆い・印・完成の光）が読む色を、世界ごとに差し替える。 */
export const wallColorStyles: Record<WallWorld, CSSProperties> = {
  plaster: vars({
    frame: "#5b3a1e",
    sand: "#85592f",
    "raked-lit": "rgb(92 112 150 / 0.42)",
    "raked-crest": "rgb(255 214 130 / 0.95)",
    sprout: "#fff3dc",
    "sprout-on-moss": "#8a4b12",
  }),
  rooms: vars({
    frame: "#3a302a",
    sand: "#ead9b8",
    "raked-lit": "rgb(255 214 140 / 0.16)",
    "raked-crest": "rgb(255 196 92 / 0.9)",
    sprout: "#7a5a2e",
    "sprout-on-moss": "#4d6330",
  }),
  yard: vars({
    frame: "#4d5662",
    "raked-lit": "rgb(255 250 235 / 0.2)",
    "raked-crest": "rgb(255 252 242 / 0.85)",
  }),
  kura: vars({
    frame: "#2b323c",
    sand: "#6a737e",
    "raked-lit": "rgb(255 236 196 / 0.55)",
    "raked-crest": "rgb(255 214 130 / 0.95)",
    sprout: "#f4f1e6",
    "sprout-on-moss": "#dbe9ff",
  }),
  paint: vars({
    frame: "#7d3b28",
    sand: "#b9654a",
    "raked-lit": "rgb(255 250 225 / 0.5)",
    "raked-crest": "rgb(255 250 210 / 0.9)",
    sprout: "#fff4e6",
    "sprout-on-moss": "#1f5d78",
  }),
};
