import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/skyscrapers/assets/ground-motif.svg";

export const skyscrapersGroundDesign = {
  motifUrl,
  groundColor: "#a9cfbe",
  lineColor: "#22584a",
  ownColor: "oklch(0.52 0.11 75)",
} as const satisfies PlayGroundDesign;
