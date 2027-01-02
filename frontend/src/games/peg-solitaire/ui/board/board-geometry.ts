import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
  type PegSolitairePosition,
} from "@/games/peg-solitaire/puzzle/board";

/** 盤の左上を原点とし、隣り合う穴の真ん中どうしの距離（間隔）を1とする。 */
export type BoardPoint = { x: number; y: number };

/** ペグと穴の直径の、間隔に対する比。ペグが刺さると、下の穴が全部隠れる。 */
export const PEG_DIAMETER = 2 * playFigureProportions.largestDiscRadius;
export const HOLE_DIAMETER = 2 * playFigureProportions.smallestDiscRadius;

/** 指で引いている間、ペグの下の端を、指の真ん中からこれだけ上に浮かせる。 */
const TOUCH_CLEARANCE_PX = 30;

/** 端の穴を狙った指が盤の外へずれても、その穴を押したことにする距離。 */
const NEAREST_HOLE_REACH = 1;

/** 引いたペグを離した所から、跳び先とみなす穴の真ん中までの距離。 */
const LANDING_REACH = 0.75;

export function getHoleCenter({
  row,
  column,
}: PegSolitairePosition): BoardPoint {
  return { x: column + 0.5, y: row + 0.5 };
}

function getDistance(first: BoardPoint, second: BoardPoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

/** `points` のどれかから `reach` 以内にある穴のうち、いちばん近い穴。 */
function findNearestOf(
  { holes }: PegSolitaireBoard,
  holeIndices: readonly number[],
  points: readonly BoardPoint[],
  reach: number,
): number | null {
  const nearest = holeIndices
    .map((holeIndex) => {
      const center = getHoleCenter(holes[holeIndex]!);
      return {
        holeIndex,
        distance: Math.min(
          ...points.map((point) => getDistance(center, point)),
        ),
      };
    })
    .filter(({ distance }) => distance <= reach)
    .sort((left, right) => left.distance - right.distance)[0];
  return nearest?.holeIndex ?? null;
}

/** 触れた所の穴。穴の並びの外では、1間隔以内のいちばん近い穴。それより遠ければ null。 */
export function findTouchedHole(
  board: PegSolitaireBoard,
  point: BoardPoint,
): number | null {
  return (
    findPegSolitaireHole(board, {
      row: Math.floor(point.y),
      column: Math.floor(point.x),
    }) ??
    findNearestOf(board, [...board.holes.keys()], [point], NEAREST_HOLE_REACH)
  );
}

/**
 * 引いたペグを離したときの跳び先。指を跳び先に合わせる人と、浮いて見えているペグを合わせる人の
 * どちらでも入るよう、どちらか近い方で決める。`landings` は跳べる穴で、互いに2間隔より離れている。
 * 跳べる穴が近くに無ければ、いちばん近い穴。盤の外では null。
 */
export function findDroppedHole(
  board: PegSolitaireBoard,
  landings: readonly number[],
  pointer: BoardPoint,
  peg: BoardPoint,
): number | null {
  const points = [pointer, peg];
  return (
    findNearestOf(board, landings, points, LANDING_REACH) ??
    findNearestOf(board, [...board.holes.keys()], points, LANDING_REACH)
  );
}

/** 引いている間のペグの真ん中。指では、ペグと跳び先が指に隠れないよう浮かせる。 */
export function getCarriedPegCenter(
  pointer: BoardPoint,
  { lifted, intervalPx }: { lifted: boolean; intervalPx: number },
): BoardPoint {
  return lifted
    ? {
        x: pointer.x,
        y: pointer.y - TOUCH_CLEARANCE_PX / intervalPx - PEG_DIAMETER / 2,
      }
    : pointer;
}
