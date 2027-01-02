import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const matchstickGroundDesign = {
  // 棒の細い白い面を見分けながら数字を読むので、軸の木の淡さではなく、白とのいちばん差が大きい段にする。
  ...playPalette.wood.deep,
} as const satisfies PlayGroundDesign;
