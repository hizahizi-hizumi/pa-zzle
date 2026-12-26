import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const pearlLoopGroundDesign = {
  groundColor: "#b3bdea",
  lineColor: "#34428f",
  ownColor: "oklch(0.47 0.19 266)",
  partColors: {
    mark: "color-mix(in oklab, var(--play-own-color) 95%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
