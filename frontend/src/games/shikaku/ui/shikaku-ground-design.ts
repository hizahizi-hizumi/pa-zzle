import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shikaku/assets/ground-motif.svg";

export const shikakuGroundDesign = {
  motifUrl,
  lineColor: "#235080",
} as const satisfies PlayGroundDesign;
