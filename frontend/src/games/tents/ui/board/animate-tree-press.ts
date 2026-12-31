import {
  measureSvgUnitsPerScreenPx,
  playRefusalNudge,
  prefersReducedMotion,
} from "@/lib/motion";

const TREE_PRESS_MARK_MS = 260;

export function animateTreePress(cellElement: Element | undefined): void {
  if (prefersReducedMotion()) {
    // 寄せる代わりに、押したマスの色で返す。
    cellElement
      ?.querySelector("[data-press-mark]")
      ?.animate?.([{ opacity: 1 }, { opacity: 1 }], TREE_PRESS_MARK_MS);
    return;
  }
  // 赤い木は、いつもの木の上に重ねて描いているので、どちらも寄せる。
  for (const tree of cellElement?.querySelectorAll("[data-tree-standing]") ??
    []) {
    playRefusalNudge(tree, {
      unitsPerScreenPx: measureSvgUnitsPerScreenPx(tree),
    });
  }
}
