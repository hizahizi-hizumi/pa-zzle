import { useLayoutEffect, useMemo, useRef } from "react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import type { PiecePlacement } from "@/games/packing-puzzle/ui/board/board-geometry";
import type { CookieDough } from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type PackingPuzzleCrumbsProps = {
  shape: PackingPuzzleShape;
  placement: PiecePlacement;
  dough: CookieDough;
  /** クッキーがすき間に着くまでの時間。着いてから散らす。 */
  delayMs: number;
};

const SCATTER_MS = 360;
/** 長さは、どれも1マスを 1 とする。 */
const START_DISTANCE_CELLS = 0.52;
const SHORTEST_TRAVEL_CELLS = 0.34;

/** 縁の近くから、形の中心と反対の向きへ、マスごとに1つ散らす。 */
function listCrumbs({ cells, rowCount, columnCount }: PackingPuzzleShape) {
  return cells.map(({ row, column }, index) => {
    const x = column + 0.5;
    const y = row + 0.5;
    const angle =
      Math.atan2(y - rowCount / 2, x - columnCount / 2) +
      (index % 2 === 0 ? 0.4 : -0.4);
    const travel = SHORTEST_TRAVEL_CELLS + (index % 3) * 0.1;
    return {
      x: x + Math.cos(angle) * START_DISTANCE_CELLS,
      y: y + Math.sin(angle) * START_DISTANCE_CELLS,
      travelX: Math.cos(angle) * travel,
      travelY: Math.sin(angle) * travel,
    };
  });
}

/** クッキーを押し込んだときに、縁からこぼれるかけら。 */
export function PackingPuzzleCrumbs({
  shape,
  placement: { x, y, cellPx },
  dough,
  delayMs,
}: PackingPuzzleCrumbsProps) {
  const crumbsRef = useRef<SVGSVGElement>(null);
  const crumbs = useMemo(() => listCrumbs(shape), [shape]);

  useLayoutEffect(() => {
    const elements = [...(crumbsRef.current?.children ?? [])];
    if (typeof elements[0]?.animate !== "function" || prefersReducedMotion()) {
      return;
    }
    const animations = crumbs.map(({ travelX, travelY }, index) =>
      elements[index]!.animate(
        [
          { transform: "none", opacity: 1 },
          { opacity: 1, offset: 0.6 },
          { transform: `translate(${travelX}px, ${travelY}px)`, opacity: 0 },
        ],
        {
          duration: SCATTER_MS,
          delay: delayMs,
          easing: MOTION_EASING.enter,
        },
      ),
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [crumbs, delayMs]);

  return (
    <svg
      ref={crumbsRef}
      aria-hidden="true"
      data-crumbs=""
      className="pointer-events-none absolute z-10 overflow-visible"
      style={{
        left: x,
        top: y,
        width: shape.columnCount * cellPx,
        height: shape.rowCount * cellPx,
      }}
      viewBox={`0 0 ${shape.columnCount} ${shape.rowCount}`}
    >
      {crumbs.map((crumb, index) => (
        <rect
          key={`${crumb.x},${crumb.y}`}
          x={crumb.x}
          y={crumb.y}
          width={0.07 + (index % 2) * 0.03}
          height={0.07}
          rx={0.02}
          fill={index % 2 === 0 ? dough.edge : dough.toasted}
          opacity={0}
        />
      ))}
    </svg>
  );
}
