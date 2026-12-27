import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const tsumeShogiGroundDesign = {
  ...playPalette.wood.medium,
} as const satisfies PlayGroundDesign;
