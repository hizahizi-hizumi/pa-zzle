import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/shikaku/assets/ground-motif.svg";

export const shikakuGroundDesign = {
  motifUrl,
  groundColor: "#b7c9db",
  lineColor: "#235080",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
