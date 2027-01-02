import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import type { BoardPoint } from "@/games/bridges/ui/board/board-geometry";
import { measureSvgUnitsPerScreenPx, playRefusalNudge } from "@/lib/motion";

/** 阻んだ橋の赤は動かないので、動きを減らす設定でも返す。 */
export const BLOCKED_REACTION_MS = 800;
/** 途中の色を見せず、見せ終えたら一度に元の色へ戻す。 */
const outlineKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

/** 阻んだ橋を赤く見せ、触れた島を、橋を架けようとした向きへ1回だけ寄せる。 */
export function flashBlockingBridges(
  figure: SVGSVGElement | null,
  island: number,
  toward: BoardPoint,
): Animation[] {
  if (!figure) {
    return [];
  }
  const outlines = [
    ...figure.querySelectorAll(`[${bridgesFigureParts.blockingBridge}]`),
  ].flatMap(
    (outline) =>
      outline.animate?.(outlineKeyframes, {
        duration: BLOCKED_REACTION_MS,
      }) ?? [],
  );
  const islandElement = figure.querySelector(
    `[${bridgesFigureParts.island}="${island}"]`,
  );
  const nudge = playRefusalNudge(islandElement, {
    toward,
    unitsPerScreenPx: measureSvgUnitsPerScreenPx(islandElement),
  });
  return nudge === null ? outlines : [...outlines, nudge];
}
