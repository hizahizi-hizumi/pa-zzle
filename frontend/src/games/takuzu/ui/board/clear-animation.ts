import { animateClearParts } from "@/components/BoardClearAnimation";
import { animateClearChange } from "@/games/play-motion";

/** 解き終えると、最初からある数字も入れた数字と同じ色に替え、結果へ移るまで残す。 */
export const clearedGivenDigitClassName =
  "group-data-cleared/clear:text-play-own";

export function animateTakuzuClear(container: HTMLElement): Animation[] {
  return [
    ...Array.from(
      container.querySelectorAll('[data-takuzu-tile="given"]'),
    ).flatMap((digit) =>
      // 終わりの色は、解き終えたときのクラスが決める。
      animateClearChange(digit, { color: "var(--play-given)" }, {}),
    ),
    ...animateClearParts(container),
  ];
}
