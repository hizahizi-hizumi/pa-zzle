import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const make24GroundDesign = {
  groundColor: "#cbd5ee",
  lineColor: "#3a57a8",
  ownColor: "oklch(0.41 0.15 255)",
  partColors: {
    // 方眼は目盛りとして数えないので、式の字より目立たない薄さにする。
    rule: "color-mix(in oklab, transparent 80%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
