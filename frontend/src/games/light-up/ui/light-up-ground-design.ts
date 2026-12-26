import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const lightUpGroundDesign = {
  groundColor: "#b9c6dc",
  lineColor: "#143c7c",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 塗らない床の上で、黒いマスの並びと行・列を数えられる濃さにする。
    rule: "color-mix(in oklab, transparent 45%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
