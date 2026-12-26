import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/loop-puzzle/assets/ground-motif.svg";

export const loopPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#9bc573",
  lineColor: "#38662a",
  ownColor: "oklch(0.48 0.13 149)",
  partColors: {
    mark: "color-mix(in oklab, var(--play-line-color) 78%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
