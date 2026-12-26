import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/make-24/assets/ground-motif.svg";

export const make24GroundDesign = {
  motifUrl,
  groundColor: "#cbd5ee",
  lineColor: "#3a57a8",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
