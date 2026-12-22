import type { CSSProperties } from "react";

import type { World } from "@/games/nurikabe/ui/prototype/world";

function noise(color: string, frequency: string, octaves: number): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${color} 0 0 0 1.3 -.55'/></filter><rect width='600' height='600' filter='url(#n)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const dark = "0.2 0 0 0 0 0.15 0 0 0 0 0.1";
const light = "1 0 0 0 0 1 0 0 0 0 1";

/** 盤のまわりの地。見出しの文字が読める明るさにとどめ、盤面と競わせない。 */
export const worldGroundStyles: Record<Exclude<World, "now">, CSSProperties> = {
  ink: {
    backgroundColor: "#ccd2c6",
    backgroundImage: noise("0.2 0 0 0 0 0.25 0 0 0 0 0.2", "0.9", 2),
  },
  sand: {
    backgroundColor: "#d3d9bd",
    backgroundImage: noise("0.35 0 0 0 0 0.45 0 0 0 0 0.2", "0.4", 2),
  },
  sandgrid: {
    backgroundColor: "#d3d9bd",
    backgroundImage: noise("0.35 0 0 0 0 0.45 0 0 0 0 0.2", "0.4", 2),
  },
  sandcheck: {
    backgroundColor: "#d3d9bd",
    backgroundImage: noise("0.35 0 0 0 0 0.45 0 0 0 0 0.2", "0.4", 2),
  },
  isles: {
    backgroundColor: "#c4e6e6",
    backgroundImage: noise(light, "0.008 0.03", 2),
  },
  plaster: {
    backgroundColor: "#e3d3b8",
    backgroundImage: `repeating-linear-gradient(90deg, rgb(90 60 30 / 0.16) 0 1px, transparent 1px 100px), ${noise("0.55 0 0 0 0 0.4 0 0 0 0 0.2", "0.006 0.3", 2)}`,
  },
  block: {
    backgroundColor: "#dde3e5",
    backgroundImage: noise("0.4 0 0 0 0 0.5 0 0 0 0 0.55", "0.7 0.02", 2),
  },
};

export { dark as darkNoise, light as lightNoise, noise };
