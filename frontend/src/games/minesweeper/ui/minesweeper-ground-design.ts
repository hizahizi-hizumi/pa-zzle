import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const minesweeperGroundDesign = {
  ...playPalette.grass.light,
} as const satisfies PlayGroundDesign;
