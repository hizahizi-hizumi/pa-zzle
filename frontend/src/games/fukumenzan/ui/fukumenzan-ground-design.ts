import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const fukumenzanGroundDesign = {
  ...playPalette.ochre.medium,
  partColors: {
    // 問題の文字と入れた数字が同じ筆算に並ぶので、計算した色では、入れた数字との濃さの差が足りない。
    given: "color-mix(in oklab, var(--play-line-color) 28%, #1b2026)",
    // 候補は小さい字なので、選んだ面の上で計算した色（`play-own-on-selected` も）を使うと面に沈む。選んだ面の上でも、この色のまま書く。
    memo: "color-mix(in oklab, var(--play-own-color) 70%, black)",
  },
} as const satisfies PlayGroundDesign;
