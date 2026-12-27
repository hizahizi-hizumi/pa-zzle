import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const waterSortGroundDesign = {
  ...playPalette.water.medium,
} as const satisfies PlayGroundDesign;
