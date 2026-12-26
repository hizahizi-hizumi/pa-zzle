import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/bridges/assets/ground-motif.svg";

export const bridgesGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  motifScale: 1,
  groundColor: "#8dbecb",
  lineColor: "#1b4f60",
  ownColor: "#ab7443",
} as const satisfies PlayGroundDesign;
