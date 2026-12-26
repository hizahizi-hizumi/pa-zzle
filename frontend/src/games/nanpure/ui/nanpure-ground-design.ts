import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/nanpure/assets/ground-motif.svg";

export const nanpureGroundDesign = {
  motifUrl,
  lineColor: "#5f4499",
} as const satisfies PlayGroundDesign;
