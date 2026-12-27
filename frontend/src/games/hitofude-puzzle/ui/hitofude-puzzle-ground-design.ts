import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const hitofudePuzzleGroundDesign = {
  ...playPalette.teal.light,
} as const satisfies PlayGroundDesign;
