import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramBoard,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import { compareLengths } from "@/games/tangram/puzzle/exact-length";
import {
  type DecimalPoint,
  listPolygonEdges,
  measureEdge,
  moveAlongEdge,
  subtractPoints,
  type TangramPoint,
  type TangramPolygon,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  measureTangramCoverage,
  TOUCHING_AREA,
} from "@/games/tangram/puzzle/piece-coverage";
import {
  getTangramPolygonCenter,
  TANGRAM_SMALL_LEG,
  tangramSideSumLengths,
} from "@/games/tangram/puzzle/pieces";
import { canPlaceTangramPiece } from "@/games/tangram/puzzle/rules";

/** 離した所から、合わせる点までの距離の上限。 */
export const TANGRAM_SNAP_DISTANCE = 0.65 * TANGRAM_SMALL_LEG;

/** 影の辺の上で、どちらかの端からピースの辺を並べた長さだけ離れた点。 */
function listSideStops(outline: TangramPolygon): TangramPoint[] {
  return listPolygonEdges(outline).flatMap(([start, end]) => {
    const { direction, length } = measureEdge(start, end);
    const back = measureEdge(end, start).direction;
    return tangramSideSumLengths
      .filter((stop) => compareLengths(stop, length) < 0)
      .flatMap((stop) => [
        moveAlongEdge(start, direction, stop),
        moveAlongEdge(end, back, stop),
      ]);
  });
}

type CanLand = (position: TangramPoint) => boolean;

/** ピースの中心を `center` に合わせたときに、合わせる先のうち `canLand` が真になるいちばん近い所を引く関数を作る。 */
function createLandingFinder(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
  canLand: CanLand,
) {
  const shape = getTangramPieceShape(state, pieceIndex);
  const shapeCenter = getTangramPolygonCenter(shape);

  function findNearest(
    positions: readonly TangramPoint[],
    farthest: number = TANGRAM_SNAP_DISTANCE,
  ): TangramPoint | null {
    return (
      positions
        .map((position) => {
          const { x, y } = toDecimalPoint(position);
          return {
            position,
            distance: Math.hypot(
              x + shapeCenter.x - center.x,
              y + shapeCenter.y - center.y,
            ),
          };
        })
        .filter(({ distance }) => distance <= farthest)
        .toSorted((first, second) => first.distance - second.distance)
        .find(({ position }) => canLand(position))?.position ?? null
    );
  }

  function listPositionsAt(targets: readonly TangramPoint[]): TangramPoint[] {
    return targets.flatMap((target) =>
      shape.map((corner) => subtractPoints(target, corner)),
    );
  }

  const current = state[pieceIndex]?.position ?? null;
  const cornerPositions = [
    ...(current === null ? [] : [current]),
    ...listPositionsAt([
      ...board.outline,
      ...listOtherPlacedTangramPolygons(state, pieceIndex).flat(),
    ]),
  ];
  const sidePositions = listPositionsAt(listSideStops(board.outline));
  return {
    findNearby: () =>
      findNearest(cornerPositions) ?? findNearest(sidePositions),
    findAnywhere: () =>
      findNearest(
        [...cornerPositions, ...sidePositions],
        Number.POSITIVE_INFINITY,
      ),
  };
}

/**
 * ピースの中心を `center` に合わせて離したときに落ち着く所。無ければ `null`。
 * 近い順に、影の角と置いてあるほかのピースの角へ、ピースの角を合わせる。今置いてある所も、合わせる先に入れる。
 * どれにも置けないときだけ、影の辺の途中の点へ合わせる。近くに合わせる先が無くても、はみ出しも重なりもしない所で離したなら、
 * 離れていても、いちばん近い所へ合わせる。
 */
export function findTangramLanding(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramPoint | null {
  const { findNearby, findAnywhere } = createLandingFinder(
    board,
    state,
    pieceIndex,
    center,
    (position) => canPlaceTangramPiece(board, state, pieceIndex, position),
  );
  const landing = findNearby();
  if (landing !== null) {
    return landing;
  }
  const { outsideArea, overlappedArea } = measureTangramCoverage(
    board,
    state,
    pieceIndex,
    center,
  );
  return Math.max(outsideArea, overlappedArea) < TOUCHING_AREA
    ? findAnywhere()
    : null;
}

/** 置いてあるほかのピースが無ければ落ち着く、近くの所。無ければ `null`。 */
export function findTangramBlockedLanding(
  board: TangramBoard,
  state: TangramState,
  pieceIndex: number,
  center: DecimalPoint,
): TangramPoint | null {
  const alone = state.map((piece, index) =>
    index === pieceIndex ? piece : { ...piece, position: null },
  );
  return createLandingFinder(board, state, pieceIndex, center, (position) =>
    canPlaceTangramPiece(board, alone, pieceIndex, position),
  ).findNearby();
}
