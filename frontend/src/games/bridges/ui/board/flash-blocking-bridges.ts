import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import { measureSvgUnitsPerScreenPx, playRefusalNudge } from "@/lib/motion";

export const BLOCKED_REACTION_MS = 600;
const blockingBridgeKeyframes: Keyframe[] = [{ opacity: 1 }, { opacity: 1 }];

/** `attemptDirection` は、架けようとした向き。座標が増える向きを 1 とする。 */
export function flashBlockingBridges(
  figure: SVGSVGElement | null,
  attemptDirection: 1 | -1,
): void {
  if (!figure) {
    return;
  }
  for (const outline of figure.querySelectorAll(
    `[${bridgesFigureParts.blockingBridge}]`,
  )) {
    // 色は動かないので、動きを減らす設定でも返す。
    outline.animate?.(blockingBridgeKeyframes, {
      duration: BLOCKED_REACTION_MS,
    });
    const bridge = outline.closest(`[${bridgesFigureParts.bridgeEdge}]`);
    if (bridge) {
      playRefusalNudge(bridge, {
        toward:
          bridge.getAttribute(bridgesFigureParts.bridgeCrossAxis) === "y"
            ? { x: 0, y: attemptDirection }
            : { x: attemptDirection, y: 0 },
        unitsPerScreenPx: measureSvgUnitsPerScreenPx(bridge),
      });
    }
  }
}
