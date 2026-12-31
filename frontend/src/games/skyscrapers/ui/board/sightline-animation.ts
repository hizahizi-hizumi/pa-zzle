import { prefersReducedMotion } from "@/lib/motion";

/** 何棟見えるかを数えられる長さ。 */
const LIT_MS = 1_200;

/** `selector` の物を、`lit` の姿のまま `LIT_MS` だけ見せる。 */
function lightParts(
  board: HTMLElement,
  selector: string,
  lit: Keyframe,
): Animation[] {
  return Array.from(board.querySelectorAll(selector)).flatMap(
    (part) => part.animate?.([lit, lit], LIT_MS) ?? [],
  );
}

export type MatchedSightline = {
  /** 数字の札を引く `data-clue` の値。 */
  clueKey: string;
  visibleCellIndices: readonly number[];
};

/** 全部建って数字と合ったとき、その数字の札と、そこから見えるビルのマスを、同時に明るくし、同時に戻す。 */
export function animateMatchedSightline(
  board: HTMLElement,
  { clueKey, visibleCellIndices }: MatchedSightline,
): readonly Animation[] {
  if (prefersReducedMotion()) {
    return [];
  }
  const sign = `[data-clue="${clueKey}"] [data-sign-lit]`;
  return [
    ...lightParts(board, sign, { opacity: 1 }),
    ...lightParts(board, `${sign} [data-sign-face]`, {
      fill: "var(--city-lamp)",
    }),
    ...visibleCellIndices.flatMap((cellIndex) =>
      lightParts(board, `[data-lot-glow="${cellIndex}"]`, { opacity: 1 }),
    ),
  ];
}
