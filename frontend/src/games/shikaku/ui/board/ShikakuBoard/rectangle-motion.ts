import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

const DRAW_DURATION_MS = 140;
const ERASE_DURATION_MS = 130;

const DRAW_EASING = "ease-out";
const ERASE_EASING = "ease-in";

const shown = "inset(0 0 0 0)";
const hiddenByAxis = {
  horizontal: { start: "inset(0 100% 0 0)", end: "inset(0 0 0 100%)" },
  vertical: { start: "inset(0 0 100% 0)", end: "inset(100% 0 0 0)" },
} as const;

function getHidden({ height, width }: ShikakuRectangle) {
  return hiddenByAxis[width >= height ? "horizontal" : "vertical"];
}

export function animateDrawing(
  element: Element | null,
  rectangle: ShikakuRectangle,
): void {
  element?.animate?.(
    [{ clipPath: getHidden(rectangle).start }, { clipPath: shown }],
    { duration: DRAW_DURATION_MS, easing: DRAW_EASING },
  );
}

export function animateErasing(
  element: Element | null,
  rectangle: ShikakuRectangle,
): Animation | undefined {
  return element?.animate?.(
    [{ clipPath: shown }, { clipPath: getHidden(rectangle).end }],
    { duration: ERASE_DURATION_MS, easing: ERASE_EASING, fill: "forwards" },
  );
}
