import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const pipePuzzleGroundDesign = {
  ...playPalette.water.light,
} as const satisfies PlayGroundDesign;
