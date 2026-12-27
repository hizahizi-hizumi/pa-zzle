import type { ZukanVerticalSpan } from "@/app/game-home/GameHomeScreen/zukan-change-reveal";

export function readZukanSheetView(scroller: Element): ZukanVerticalSpan {
  const { top, height } = scroller.getBoundingClientRect();
  const coveredBottom =
    Number.parseFloat(getComputedStyle(scroller).scrollPaddingBottom) || 0;
  return { top, bottom: top + height - coveredBottom };
}
