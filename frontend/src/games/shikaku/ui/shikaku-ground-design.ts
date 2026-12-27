import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const shikakuGroundDesign = {
  ...playPalette.magenta.deep,
} as const satisfies PlayGroundDesign;
