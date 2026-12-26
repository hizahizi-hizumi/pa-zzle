import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/skyscrapers/assets/ground-motif.svg";

export const skyscrapersGroundDesign = {
  motifUrl,
  lineColor: "#22584a",
} as const satisfies PlayGroundDesign;
