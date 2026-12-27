import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const slidePuzzleGroundDesign = {
  ...playPalette.rose.light,
} as const satisfies PlayGroundDesign;
