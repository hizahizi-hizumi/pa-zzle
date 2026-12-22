import {
  type LightUpBoard,
  type LightUpPlacements,
  listLightUpNeighborIndices,
  listLightUpSightIndices,
} from "@/games/light-up/puzzle/board";

/**
 * 数字に接する電球の数と数字の比べ。
 * - `short`: 足りない
 * - `exact`: ちょうど
 * - `over`: 多すぎる
 */
export type LightUpClueState = "short" | "exact" | "over";

/**
 * 今の盤面だけから分かるルール違反。答えとの照合は含めない。
 * - `conflictingBulbIndices`: 間に黒いマスを挟まずに同じ行か列にあり、照らし合う電球。
 * - `overfilledClueIndices`: 接する電球が数字より多い黒いマス。
 */
export type LightUpRuleViolations = {
  conflictingBulbIndices: readonly number[];
  overfilledClueIndices: readonly number[];
};

function hasBulb(placements: LightUpPlacements, cellIndex: number): boolean {
  return placements[cellIndex] === "bulb";
}

/** 照らされた白いマス。電球を置いたマスも照らされている。黒いマスはいつも `false`。 */
export function listLightUpLitCells(
  board: LightUpBoard,
  placements: LightUpPlacements,
): boolean[] {
  const lit = board.squares.map(() => false);
  placements.forEach(function lightFromBulb(placement, cellIndex) {
    if (placement !== "bulb" || board.squares[cellIndex]?.kind !== "white") {
      return;
    }
    lit[cellIndex] = true;
    for (const sightIndex of listLightUpSightIndices(board, cellIndex)) {
      lit[sightIndex] = true;
    }
  });
  return lit;
}

export function countLightUpClueBulbs(
  board: LightUpBoard,
  placements: LightUpPlacements,
  cellIndex: number,
): number {
  return listLightUpNeighborIndices(board.size, cellIndex).filter(
    (neighborIndex) => hasBulb(placements, neighborIndex),
  ).length;
}

/** 数字のある黒いマスだけ比べ、それ以外のマスには `null` を返す。 */
export function getLightUpClueState(
  board: LightUpBoard,
  placements: LightUpPlacements,
  cellIndex: number,
): LightUpClueState | null {
  const square = board.squares[cellIndex];
  if (square?.kind !== "black" || square.clue === null) {
    return null;
  }

  const bulbCount = countLightUpClueBulbs(board, placements, cellIndex);
  if (bulbCount < square.clue) {
    return "short";
  }
  return bulbCount === square.clue ? "exact" : "over";
}

export function findLightUpRuleViolations(
  board: LightUpBoard,
  placements: LightUpPlacements,
): LightUpRuleViolations {
  const conflictingBulbIndices: number[] = [];
  const overfilledClueIndices: number[] = [];
  board.squares.forEach(function inspectCell(square, cellIndex) {
    if (square.kind === "white") {
      const conflicting =
        hasBulb(placements, cellIndex) &&
        listLightUpSightIndices(board, cellIndex).some((sightIndex) =>
          hasBulb(placements, sightIndex),
        );
      if (conflicting) {
        conflictingBulbIndices.push(cellIndex);
      }
      return;
    }
    if (getLightUpClueState(board, placements, cellIndex) === "over") {
      overfilledClueIndices.push(cellIndex);
    }
  });
  return { conflictingBulbIndices, overfilledClueIndices };
}

export function hasLightUpRuleViolation(
  violations: LightUpRuleViolations,
): boolean {
  return (
    violations.conflictingBulbIndices.length > 0 ||
    violations.overfilledClueIndices.length > 0
  );
}

/** 白いマスが全部照らされ、照らし合う電球が無く、数字が全部ちょうどならクリア。印は判定に効かない。 */
export function isLightUpSolved(
  board: LightUpBoard,
  placements: LightUpPlacements,
): boolean {
  const lit = listLightUpLitCells(board, placements);
  const everyWhiteLit = board.squares.every(
    (square, cellIndex) => square.kind !== "white" || lit[cellIndex],
  );
  const everyClueExact = board.squares.every(
    function isClueSatisfied(_, cellIndex) {
      const clueState = getLightUpClueState(board, placements, cellIndex);
      return clueState === null || clueState === "exact";
    },
  );
  return (
    everyWhiteLit &&
    everyClueExact &&
    findLightUpRuleViolations(board, placements).conflictingBulbIndices
      .length === 0
  );
}
