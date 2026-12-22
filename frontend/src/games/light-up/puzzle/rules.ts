import {
  type LightUpBoard,
  type LightUpPlacements,
  listLightUpNeighborIndices,
  listLightUpSightIndices,
} from "@/games/light-up/puzzle/board";

export type LightUpClueState = "short" | "exact" | "over";

export type LightUpRuleViolations = {
  conflictingBulbIndices: readonly number[];
  overfilledClueIndices: readonly number[];
};

function hasBulb(placements: LightUpPlacements, cellIndex: number): boolean {
  return placements[cellIndex] === "bulb";
}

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
