import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import { getSwellScale } from "@/games/shikaku/ui/board/board-geometry";

const WRAP_DURATION_MS = 160;
const UNWRAP_DURATION_MS = 130;
const CUT_DURATION_MS = 110;

const shown = "inset(0 0 0 0)";
const hiddenByAxis = {
  horizontal: { start: "inset(0 100% 0 0)", end: "inset(0 0 0 100%)" },
  vertical: { start: "inset(0 0 100% 0)", end: "inset(100% 0 0 0)" },
} as const;

function getHidden({ height, width }: ShikakuRectangle) {
  return hiddenByAxis[width >= height ? "horizontal" : "vertical"];
}

export function animateWrapping(
  element: Element | null,
  rectangle: ShikakuRectangle,
): void {
  element?.animate?.(
    [{ clipPath: getHidden(rectangle).start }, { clipPath: shown }],
    { duration: WRAP_DURATION_MS, easing: "ease-out" },
  );
}

export function animateUnwrapping(
  element: Element | null,
  rectangle: ShikakuRectangle,
): Animation | undefined {
  return element?.animate?.(
    [{ clipPath: shown }, { clipPath: getHidden(rectangle).end }],
    { duration: UNWRAP_DURATION_MS, easing: "ease-in", fill: "forwards" },
  );
}

export function animateCut(element: HTMLElement | null): void {
  element?.animate?.(
    [
      { transform: `scale(${getSwellScale(element)})` },
      { transform: "scale(1)" },
    ],
    {
      duration: CUT_DURATION_MS,
      easing: "ease-out",
    },
  );
}
