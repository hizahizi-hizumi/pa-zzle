import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/takuzu/assets/ground-motif.svg";

export const takuzuGroundDesign = {
  motifUrl,
  groundColor: "#dbd5c6",
  lineColor: "#245842",
  ownColor: "oklch(0.6 0.17 150)",
  partColors: {
    "ground-cut": "#cec7b6",
    board: "#e4f3e3",
    "wrong-face": "#f7d5cd",
    given: "#15392b",
    mark: "color-mix(in oklab, var(--play-board) 62%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
