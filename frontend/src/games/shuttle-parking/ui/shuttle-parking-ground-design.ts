import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shuttle-parking/assets/ground-motif.svg";

export const shuttleParkingGroundDesign = {
  motifUrl,
  groundColor: "#ecd2ae",
  lineColor: "#7c481a",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    related:
      "color-mix(in oklab, var(--play-board) 91%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
