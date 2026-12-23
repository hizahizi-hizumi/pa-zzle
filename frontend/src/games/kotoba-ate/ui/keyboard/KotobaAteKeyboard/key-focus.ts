import type { KotobaAteKeyGround } from "@/games/kotoba-ate/ui/mark-appearance";

const outlineClassName =
  "focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2";

/** フォーカスの輪郭。調べた結果の色と間違えないよう、地の上の文字の色で描く。 */
export const keyFocusClassNames = {
  light: `${outlineClassName} focus-visible:outline-[#23262b]`,
  dark: `${outlineClassName} focus-visible:outline-[#f4f1e8]`,
} as const satisfies Record<KotobaAteKeyGround, string>;
