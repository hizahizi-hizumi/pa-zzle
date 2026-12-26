import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/nurikabe/assets/ground-motif.svg";

export const nurikabeGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  groundColor: "#d9c9a6",
  lineColor: "#544a35",
  ownColor: "oklch(0.5 0.1 140)",
  partColors: {
    board: "#f6efe0",
    rule: "#dccfae",
  },
} as const satisfies PlayGroundDesign;
