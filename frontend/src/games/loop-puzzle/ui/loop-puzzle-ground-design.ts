import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const loopPuzzleGroundDesign = {
  groundColor: "#9bc573",
  lineColor: "#38662a",
  ownColor: "oklch(0.48 0.13 149)",
  partColors: {
    // 草の色と近いので、共通の色より濃くする。
    done: "var(--play-line-color)",
  },
} as const satisfies PlayGroundDesign;
