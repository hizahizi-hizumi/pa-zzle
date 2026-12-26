import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shuttle-parking/assets/ground-motif.svg";

export const shuttleParkingGroundDesign = {
  motifUrl,
  groundColor: "#ecd2ae",
  lineColor: "#7c481a",
  ownColor: "oklch(0.48 0.1 62)",
} as const satisfies PlayGroundDesign;
