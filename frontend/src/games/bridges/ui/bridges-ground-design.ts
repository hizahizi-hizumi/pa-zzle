import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const bridgesGroundDesign = {
  ...playPalette.water.deep,
} as const satisfies PlayGroundDesign;
