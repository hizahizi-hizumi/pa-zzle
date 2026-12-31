import { animateClearParts } from "@/components/BoardClearAnimation";
import { animateClearChange } from "@/games/play-motion";

export function animateMagicSquareClear(container: HTMLElement): Animation[] {
  return [
    ...animateClearParts(container),
    ...Array.from(
      container.querySelectorAll('[data-magic-square-digit="given"]'),
    ).flatMap((digit) =>
      animateClearChange(
        digit,
        {
          color: "var(--play-given)",
          fontWeight: "var(--magic-square-given-weight)",
        },
        // 終わりの色と太さは、解き終えたときのクラスが決める。
        {},
      ),
    ),
  ];
}
