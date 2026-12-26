import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fleet-puzzle/assets/ground-motif.svg";

export const fleetPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#a9c4d0",
  lineColor: "#1f5668",
  ownColor: "oklch(0.52 0.11 75)",
  partColors: {
    // 小さな船の跡なので、背景の濃い側でも形が分かるまで濃くする。
    spent:
      "color-mix(in oklab, var(--play-ground-color) 70%, var(--play-line-color))",
    done: "color-mix(in oklab, transparent 22%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
