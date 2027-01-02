import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const tangramGroundDesign = {
  ...playPalette.magenta.medium,
} as const satisfies PlayGroundDesign;
