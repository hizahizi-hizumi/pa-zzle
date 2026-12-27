import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const lineConnectGroundDesign = {
  groundColor: "#ecc4c0",
  lineColor: "#7f3254",
  // 背景の桃色のまま、間違いの赤と見間違えないよう、紫へ寄せる。
  ownColor: "oklch(0.41 0.15 346)",
} as const satisfies PlayGroundDesign;
