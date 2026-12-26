import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/make-24/assets/ground-motif.svg";

export const make24GroundDesign = {
  motifUrl,
  lineColor: "#3a57a8",
} as const satisfies PlayGroundDesign;
