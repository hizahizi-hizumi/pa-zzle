import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/line-connect/assets/ground-motif.svg";

export const lineConnectGroundDesign = {
  motifUrl,
  groundColor: "#ecc4c0",
  lineColor: "#8c3346",
  ownColor: "oklch(0.53 0.19 356)",
  partColors: {
    board: "#fdf3f0",
  },
} as const satisfies PlayGroundDesign;
