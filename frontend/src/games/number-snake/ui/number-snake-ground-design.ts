import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const numberSnakeGroundDesign = {
  ...playPalette.green.medium,
} as const satisfies PlayGroundDesign;
