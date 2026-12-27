import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/pearl-loop/assets/ground-motif.svg";

export const pearlLoopGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  motifScale: 1,
  groundColor: "#b3bdea",
  lineColor: "#34428f",
  ownColor: "oklch(0.47 0.19 266)",
  partColors: {
    mark: "color-mix(in oklab, var(--play-own-color) 95%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
