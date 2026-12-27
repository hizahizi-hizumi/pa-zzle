import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const hakoiriMusumeGroundDesign = {
  ...playPalette.wood.deep,
} as const satisfies PlayGroundDesign;
