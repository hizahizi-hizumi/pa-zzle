import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const takuzuGroundDesign = {
  ...playPalette.teal.medium,
} as const satisfies PlayGroundDesign;
