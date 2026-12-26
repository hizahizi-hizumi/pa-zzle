import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const takuzuGroundDesign = {
  groundColor: "#dbd5c6",
  lineColor: "#245842",
  ownColor: "oklch(0.51 0.15 150)",
  partColors: {
    given: "#15392b",
  },
} as const satisfies PlayGroundDesign;
