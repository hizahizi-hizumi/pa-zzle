import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/number-snake/assets/ground-motif.svg";

export const numberSnakeGroundDesign = {
  motifUrl,
  groundColor: "#b4cfb4",
  lineColor: "#2b6448",
  ownColor: "oklch(0.42 0.115 150)",
  partColors: {
    "wrong-face": "#f5d5cd",
    selected: "#f4d868",
  },
} as const satisfies PlayGroundDesign;
