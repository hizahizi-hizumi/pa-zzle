import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const lightUpGroundDesign = {
  groundColor: "#b9c6dc",
  lineColor: "#143c7c",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 塗らない壁の上でも、マスの数と行・列を数えられる濃さにする。
    rule: "color-mix(in oklab, transparent 45%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
