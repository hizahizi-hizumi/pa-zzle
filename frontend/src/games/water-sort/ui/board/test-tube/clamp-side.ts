import {
  CLAMP_HANDLE_TIP_POINTS,
  TUBE_VIEW_WIDTH,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

export type ClampSide = "left" | "right";

type HorizontalExtent = {
  left: number;
  width: number;
};

type HorizontalBounds = {
  left: number;
  right: number;
};

const HANDLE_REACH_RATIO =
  Math.max(...CLAMP_HANDLE_TIP_POINTS.map(([x]) => x)) / TUBE_VIEW_WIDTH - 1;

function getHeldClampSide(
  tube: HorizontalExtent,
  area: HorizontalBounds,
): ClampSide {
  const reach = tube.width * HANDLE_REACH_RATIO;
  const rightOverflows = tube.left + tube.width + reach > area.right;
  const leftOverflows = tube.left - reach < area.left;
  return rightOverflows && !leftOverflows ? "left" : "right";
}

export function measureHeldClampSide(
  bottle: Element,
  area: Element | null,
): ClampSide {
  if (!area) {
    return "right";
  }
  return getHeldClampSide(
    bottle.getBoundingClientRect(),
    area.getBoundingClientRect(),
  );
}

export const _private = { getHeldClampSide };
