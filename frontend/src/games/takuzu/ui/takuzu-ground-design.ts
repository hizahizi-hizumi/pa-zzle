import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/takuzu/assets/ground-motif.svg";

export const takuzuGroundDesign = {
  motifUrl,
  groundColor: "#dbd5c6",
  lineColor: "#245842",
  ownColor: "oklch(0.51 0.15 150)",
  partColors: {
    "ground-cut": "#cec7b6",
    given: "#15392b",
  },
} as const satisfies PlayGroundDesign;
