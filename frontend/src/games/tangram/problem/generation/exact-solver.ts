import {
  getTangramPieceShape,
  listOtherPlacedTangramPolygons,
  type TangramBoard,
  type TangramPieceState,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  isSamePoint,
  listPolygonEdges,
  measureEdge,
  subtractPoints,
  type TangramPoint,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  isTangramPieceFlippable,
  type TangramOrientation,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import { canPlaceTangramPiece } from "@/games/tangram/puzzle/rules";

const FULL_TURN = 8;
const HALF_TURN = 4;

/** 横に 0、時計回りに45度ごとに1つ増える向き。 */
function getDirection(start: TangramPoint, end: TangramPoint): number {
  const { direction } = measureEdge(start, end);
  return (
    (Math.round(Math.atan2(direction.y, direction.x) / (Math.PI / 4)) +
      FULL_TURN) %
    FULL_TURN
  );
}

/** 角ごとの内側の大きさ。45度を 1 とする。 */
function measureCornerSizes(polygon: TangramPolygon): number[] {
  const directions = listPolygonEdges(polygon).map(([start, end]) =>
    getDirection(start, end),
  );
  return directions.map(
    (direction, index) =>
      (directions.at(index - 1)! + HALF_TURN - direction + FULL_TURN) %
      FULL_TURN,
  );
}

function listOrientations(pieceIndex: number): TangramOrientation[] {
  const kind = tangramPieces[pieceIndex]!;
  return (isTangramPieceFlippable(kind) ? [false, true] : [false]).flatMap(
    (flipped) =>
      Array.from({ length: countTangramTurns(kind) }, (_, turn) => ({
        turn,
        flipped,
      })),
  );
}

const orientationsByPiece = tangramPieces.map((_, pieceIndex) =>
  listOrientations(pieceIndex),
);

function getStateKey(state: TangramState): string {
  return state
    .map(({ turn, flipped, position }, pieceIndex) =>
      position === null
        ? ""
        : [
            tangramPieces[pieceIndex],
            turn,
            flipped,
            position.x.whole,
            position.x.root,
            position.y.whole,
            position.y.root,
          ].join(" "),
    )
    .toSorted()
    .join();
}

/**
 * 影の埋め方の全部を、プレイの判定（`canPlaceTangramPiece`）だけで調べる。問題を作るときの探索とは別の手順で、問題集を確かめる
 * ために使う。同じ形の2枚を入れ替えただけの埋め方は、1つに数える。
 */
export function listExactTangramSolutions(board: TangramBoard): TangramState[] {
  const convexCorners = measureCornerSizes(board.outline).flatMap(
    (size, index) =>
      size < HALF_TURN ? [{ point: board.outline[index]!, size }] : [],
  );
  const empty: TangramState = tangramPieces.map(() => ({
    turn: 0,
    flipped: false,
    position: null,
  }));
  const visited = new Set<string>();
  const solutions: TangramState[] = [];

  /** 出っ張った角には、角を当てたピースしか入らない。まだ埋まっていないものがあれば、そこだけを調べればよい。 */
  function listNextPoints(placed: readonly TangramPolygon[]): TangramPoint[] {
    const unfilled = convexCorners.find(
      ({ point, size }) =>
        placed.reduce((sum, polygon) => {
          const index = polygon.findIndex((corner) =>
            isSamePoint(corner, point),
          );
          return index < 0 ? sum : sum + measureCornerSizes(polygon)[index]!;
        }, 0) < size,
    );
    return unfilled === undefined
      ? [...board.outline, ...placed.flat()]
      : [unfilled.point];
  }

  function visit(state: TangramState): void {
    const key = getStateKey(state);
    if (visited.has(key)) {
      return;
    }
    visited.add(key);
    const handPieces = state.flatMap(({ position }, pieceIndex) =>
      position === null ? [pieceIndex] : [],
    );
    if (handPieces.length === 0) {
      solutions.push(state);
      return;
    }
    const points = listNextPoints(listOtherPlacedTangramPolygons(state, -1));
    const triedKinds = new Set<string>();
    for (const pieceIndex of handPieces) {
      if (triedKinds.has(tangramPieces[pieceIndex]!)) {
        continue;
      }
      triedKinds.add(tangramPieces[pieceIndex]!);
      for (const orientation of orientationsByPiece[pieceIndex]!) {
        const turned = state.with(pieceIndex, {
          ...orientation,
          position: null,
        });
        const shape = getTangramPieceShape(turned, pieceIndex);
        for (const point of points) {
          for (const corner of shape) {
            const position = subtractPoints(point, corner);
            if (canPlaceTangramPiece(board, turned, pieceIndex, position)) {
              visit(
                turned.with(pieceIndex, {
                  ...orientation,
                  position,
                } satisfies TangramPieceState),
              );
            }
          }
        }
      }
    }
  }

  visit(empty);
  return solutions;
}
