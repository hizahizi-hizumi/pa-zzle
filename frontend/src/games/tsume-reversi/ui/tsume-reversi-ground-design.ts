import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const tsumeReversiGroundDesign = {
  ...playPalette.green.deep,
} as const satisfies PlayGroundDesign;
