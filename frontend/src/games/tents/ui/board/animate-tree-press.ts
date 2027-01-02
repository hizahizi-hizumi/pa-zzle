import {
  measureSvgUnitsPerScreenPx,
  playRefusalNudge,
  prefersReducedMotion,
  REFUSAL_NUDGE_MS,
} from "@/lib/motion";

/** 押しても何も置けない木が、右へ1回寄って戻り、木だと返す。動きを減らす設定では、寄せる代わりに、押したマスの色で返す。 */
export function animateTreePress(cellElement: Element | undefined): void {
  if (prefersReducedMotion()) {
    cellElement
      ?.querySelector("[data-press-mark]")
      ?.animate?.([{ opacity: 1 }, { opacity: 1 }], {
        duration: REFUSAL_NUDGE_MS,
      });
    return;
  }
  for (const tree of cellElement?.querySelectorAll("[data-tree]") ?? []) {
    playRefusalNudge(tree, {
      toward: { x: 1, y: 0 },
      unitsPerScreenPx: measureSvgUnitsPerScreenPx(tree),
    });
  }
}
