import { HowToPlayCarryHint } from "@/components/HowToPlayCarryHint";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardPoint,
  getPieceCoreRect,
  getRectCenter,
  type PiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";

/** 矢印を、ピースと指の印の外から始めるための、中心からの長さの割合。 */
const ARROW_START_RATIO = 0.42;
const PATH_STEPS = 60;

type DestinationHintProps = {
  /** 運ぶピースの、指で示した所。 */
  from: BoardPoint;
  to: PiecePlacement;
  shape: PackingPuzzleShape;
};

/** `from` から置いた姿の真ん中へ向かう線が、置いた姿に触れる点。中のマスを矢印で隠さないよう、ここで止める。 */
function getEntryPoint(
  from: BoardPoint,
  to: PiecePlacement,
  shape: PackingPuzzleShape,
): BoardPoint {
  const core = getRectCenter(getPieceCoreRect(to, shape));
  const points = Array.from({ length: PATH_STEPS + 1 }, (_, step) => ({
    x: from.x + ((core.x - from.x) * step) / PATH_STEPS,
    y: from.y + ((core.y - from.y) * step) / PATH_STEPS,
  }));
  return (
    points.find(({ x, y }) =>
      shape.cells.some(
        ({ row, column }) =>
          Math.floor((x - to.x) / to.cellPx) === column &&
          Math.floor((y - to.y) / to.cellPx) === row,
      ),
    ) ?? core
  );
}

export function DestinationHint({ from, to, shape }: DestinationHintProps) {
  const end = getEntryPoint(from, to, shape);
  return (
    <HowToPlayCarryHint
      arrowStart={{
        x: from.x + (end.x - from.x) * ARROW_START_RATIO,
        y: from.y + (end.y - from.y) * ARROW_START_RATIO,
      }}
      arrowEnd={end}
      outline={{
        path: createStraightOutlinePath(shape.cells, 0.06),
        transform: `translate(${to.x} ${to.y}) scale(${to.cellPx})`,
      }}
    />
  );
}
