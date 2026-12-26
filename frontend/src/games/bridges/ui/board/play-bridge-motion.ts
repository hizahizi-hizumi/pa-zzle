import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import type { BoardPoint } from "@/games/bridges/ui/board/board-geometry";
import { BRIDGE_LANDING_MS } from "@/games/bridges/ui/board/bridge-extend";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const RETRACT_MS = 100;
const LIFTED_SHADOW_SHIFT = { x: 0.05, y: 0.115 } as const;

function collapsedTransform(horizontal: boolean): string {
  return horizontal ? "scale(0, 1)" : "scale(1, 0)";
}

// SVG の要素の `transform-box` の初めの値は `view-box` なので、`transform-origin` は絵の座標でそのまま置ける。
function toOrigin({ x, y }: BoardPoint): string {
  return `${x}px ${y}px`;
}

export function playBridgeMotion(
  figure: SVGSVGElement | null,
  edge: number,
  count: BridgeCount,
  origin: BoardPoint,
  horizontal: boolean,
  extendMs: number,
): void {
  if (!figure || prefersReducedMotion()) {
    return;
  }
  const transformOrigin = toOrigin(origin);
  const collapsed = collapsedTransform(horizontal);
  if (count === 0) {
    figure
      .querySelector(`[${bridgesFigureParts.retracting}="${edge}"]`)
      ?.animate?.(
        [
          { opacity: 1, transform: "none", transformOrigin },
          { opacity: 1, transform: collapsed, transformOrigin },
        ],
        { duration: RETRACT_MS, easing: MOTION_EASING.exit },
      );
    return;
  }
  const plank = figure.querySelector(
    `[${bridgesFigureParts.bridgeEdge}="${edge}"] [${bridgesFigureParts.bridgePlank}="${count - 1}"]`,
  );
  plank?.animate?.(
    [
      { transform: collapsed, transformOrigin },
      { transform: "none", transformOrigin },
    ],
    { duration: extendMs, easing: MOTION_EASING.enter },
  );
  const lifted = `translate(${LIFTED_SHADOW_SHIFT.x}px, ${LIFTED_SHADOW_SHIFT.y}px)`;
  plank?.querySelector(`[${bridgesFigureParts.plankShadow}]`)?.animate?.(
    [
      { transform: lifted },
      {
        transform: lifted,
        offset: extendMs / (extendMs + BRIDGE_LANDING_MS),
      },
      { transform: "none" },
    ],
    {
      duration: extendMs + BRIDGE_LANDING_MS,
      easing: MOTION_EASING.standard,
    },
  );
}
