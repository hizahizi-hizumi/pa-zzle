import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/loop-puzzle/assets/ground-motif.svg";

export const loopPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#9bc573",
  lineColor: "#38662a",
  ownColor: "oklch(0.48 0.13 149)",
  partColors: {
    mark: "#578740",
    done: "#38662acf",
  },
} as const satisfies PlayGroundDesign;
