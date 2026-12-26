import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shuttle-parking/assets/ground-motif.svg";

export const shuttleParkingGroundDesign = {
  motifUrl,
  lineColor: "#7c481a",
} as const satisfies PlayGroundDesign;
