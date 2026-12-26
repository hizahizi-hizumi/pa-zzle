import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/solitaire/assets/ground-motif.svg";

export const solitaireGroundDesign = {
  motifUrl,
  groundColor: "#8fb8a0",
  lineColor: "#1f5637",
  ownColor: "oklch(0.48 0.13 149)",
  partColors: {
    // 背景の濃い側と同じ明るさになり、空いた枠が見分けられなくなるのを防ぐ。
    recess:
      "color-mix(in oklab, var(--play-ground-color) 76%, var(--play-line-color))",
    selected: "#ffeeb5",
  },
} as const satisfies PlayGroundDesign;
