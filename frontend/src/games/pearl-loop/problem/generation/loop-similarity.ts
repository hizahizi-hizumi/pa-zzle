import {
  type EdgeSet,
  hasEdge,
} from "@/games/pearl-loop/problem/generation/edge-set";
import type { LoopInterior } from "@/games/pearl-loop/problem/generation/loop-shape";
import {
  findPearlLoopEdgeToward,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

/**
 * 輪の内側の面のうち、違う面の割合がこれ以下の2問は、同じ形に見える。
 * 同じ広さの問題を、盤面の向きをそろえて比べる。
 */
export const SIMILAR_LOOP_DIFFERENCE = 0.1;

/** 輪の糸から内側の面を求める。左の盤の外から右へたどり、輪の縦の糸を越えるたびに内外が入れ替わる。 */
export function findLoopInterior(
  grid: PearlLoopGrid,
  loop: EdgeSet,
): LoopInterior {
  const faceColumns = grid.columns - 1;
  const interior = new Uint8Array(faceColumns * (grid.rows - 1));
  let inside = 0;
  for (let face = 0; face < interior.length; face += 1) {
    const row = Math.floor(face / faceColumns);
    const column = face % faceColumns;
    if (column === 0) {
      inside = 0;
    }
    const edge = findPearlLoopEdgeToward(
      grid,
      row * grid.columns + column,
      "down",
    );
    if (edge !== null && hasEdge(loop, edge)) {
      inside = 1 - inside;
    }
    interior[face] = inside;
  }
  return interior;
}

/** 盤面の広さを変えない向き。縦長の盤面は反転と180度回転の4通り、正方形は90度回転も合わせた8通り。 */
function listOrientations(
  { columns, rows }: PearlLoopGrid,
  interior: LoopInterior,
): LoopInterior[] {
  const faceColumns = columns - 1;
  const faceRows = rows - 1;
  const transposes = columns === rows ? [false, true] : [false];
  return transposes.flatMap((transposed) =>
    [false, true].flatMap((flipsRows) =>
      [false, true].map((flipsColumns) =>
        interior.map((_, face) => {
          const row = Math.floor(face / faceColumns);
          const column = face % faceColumns;
          const fromRow = flipsRows ? faceRows - 1 - row : row;
          const fromColumn = flipsColumns ? faceColumns - 1 - column : column;
          return interior[
            transposed
              ? fromColumn * faceColumns + fromRow
              : fromRow * faceColumns + fromColumn
          ]!;
        }),
      ),
    ),
  );
}

function countDifferentFaces(one: LoopInterior, other: LoopInterior): number {
  let count = 0;
  for (let face = 0; face < one.length; face += 1) {
    if (one[face] !== other[face]) {
      count += 1;
    }
  }
  return count;
}

/** 同じ広さの2つの輪の、向きをそろえて最も近くしたときの、内側の面の違いの割合。 */
export function measureLoopDifference(
  grid: PearlLoopGrid,
  one: LoopInterior,
  other: LoopInterior,
): number {
  return (
    Math.min(
      ...listOrientations(grid, other).map((oriented) =>
        countDifferentFaces(one, oriented),
      ),
    ) / one.length
  );
}

/** 輪を見せた順に受け取り、それまでに残した同じ広さの輪のどれかと同じ形に見えるなら `false` を返して捨てる。 */
export function createDistinctLoopFilter(): (
  grid: PearlLoopGrid,
  interior: LoopInterior,
) => boolean {
  const keptOrientations = new Map<string, LoopInterior[]>();
  return function keepIfDistinct(grid, interior) {
    const key = `${grid.columns}x${grid.rows}`;
    const kept = keptOrientations.get(key) ?? [];
    const isSimilar = kept.some(
      (orientation) =>
        countDifferentFaces(interior, orientation) / interior.length <=
        SIMILAR_LOOP_DIFFERENCE,
    );
    if (isSimilar) {
      return false;
    }
    keptOrientations.set(key, [...kept, ...listOrientations(grid, interior)]);
    return true;
  };
}
