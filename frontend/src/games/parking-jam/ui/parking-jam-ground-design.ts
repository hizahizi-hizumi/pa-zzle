import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/parking-jam/assets/ground-motif.svg";

export const parkingJamGroundDesign = {
  motifUrl,
  groundColor: "#b9c3c9",
  lineColor: "#33424f",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    selected: "var(--play-own-color)",
  },
} as const satisfies PlayGroundDesign;
