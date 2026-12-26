import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/line-connect/assets/ground-motif.svg";

export const lineConnectGroundDesign = {
  motifUrl,
  lineColor: "#8c3346",
} as const satisfies PlayGroundDesign;
