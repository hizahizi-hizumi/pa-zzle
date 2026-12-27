import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const lineConnectGroundDesign = {
  ...playPalette.rose.deep,
} as const satisfies PlayGroundDesign;
