import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tents/assets/ground-motif.svg";

export const tentsGroundDesign = {
  motifUrl,
  lineColor: "#48682a",
} as const satisfies PlayGroundDesign;
