import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/nurikabe/assets/ground-motif.svg";

export const nurikabeGroundDesign = {
  motifUrl,
  lineColor: "#544a35",
} as const satisfies PlayGroundDesign;
