import {
  createInitialReadingPosition,
  findNarrowestCell,
  hasCell,
  isFilledPosition,
  leavesUnfillableGap,
  listCandidatesOnCell,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/**
 * 次に埋める所の選び方。
 * - `narrowest`: 入る置き方が最も少ないマス。全部の置き方を数えるので、人の試し方より賢い。
 * - `corner`: 周りの空きが最も少ないマス（くぼみや角）。
 * - `first`: 左上から最初の空きマス。
 * - `random`: でたらめな空きマス。
 */
export const packingPuzzleTrialSpots = [
  "narrowest",
  "corner",
  "first",
  "random",
] as const;

export type PackingPuzzleTrialSpot = (typeof packingPuzzleTrialSpots)[number];

type PackingPuzzleTrialResult = {
  solved: boolean;
  placeCount: number;
  returnCount: number;
};

function listEmptyCells(
  { rowCount, columnCount }: PackingPuzzleReadingBoard,
  { low, high }: PackingPuzzleReadingPosition,
): number[] {
  return Array.from(
    { length: rowCount * columnCount },
    (_, index) => index,
  ).filter((index) => hasCell(low, high, index));
}

function pickSpot(
  board: PackingPuzzleReadingBoard,
  position: PackingPuzzleReadingPosition,
  spot: PackingPuzzleTrialSpot,
  random: ProblemRandom,
): number | null {
  if (spot === "narrowest") {
    return findNarrowestCell(board, position);
  }
  const cells = listEmptyCells(board, position);
  switch (spot) {
    case "first":
      return cells[0]!;
    case "random":
      return pickProblemValue(cells, random);
    case "corner": {
      const { columnCount } = board;
      const empty = new Set(cells);
      const openNeighborCounts = cells.map(
        (cell) =>
          [
            cell - columnCount,
            cell + columnCount,
            ...(cell % columnCount > 0 ? [cell - 1] : []),
            ...(cell % columnCount < columnCount - 1 ? [cell + 1] : []),
          ].filter((neighbor) => empty.has(neighbor)).length,
      );
      return cells[
        openNeighborCounts.indexOf(Math.min(...openNeighborCounts))
      ]!;
    }
  }
}

/**
 * 先を読まずに、1か所を選んで入るピースをでたらめな順に置き、行き詰まったら戻す解き方。
 * 広さの合わない空きが残る置き方は見て分かるので置かない。試した置き方は全部覚えている。
 */
export function playPackingPuzzleByTrial(
  board: PackingPuzzleReadingBoard,
  spot: PackingPuzzleTrialSpot,
  random: ProblemRandom,
  maximumPlaceCount: number,
): PackingPuzzleTrialResult {
  let placeCount = 0;
  let returnCount = 0;

  function play(
    position: PackingPuzzleReadingPosition,
  ): "solved" | "dead-end" | "gave-up" {
    if (isFilledPosition(position)) {
      return "solved";
    }
    const cell = pickSpot(board, position, spot, random);
    if (cell === null) {
      return "dead-end";
    }
    const untried = [...listCandidatesOnCell(board, position.candidates, cell)];
    while (untried.length > 0) {
      const [placement] = untried.splice(
        Math.floor(random() * untried.length),
        1,
      );
      if (leavesUnfillableGap(board, position, placement!)) {
        continue;
      }
      placeCount += 1;
      if (placeCount > maximumPlaceCount) {
        return "gave-up";
      }
      const outcome = play(placeOnPosition(board, position, placement!));
      if (outcome !== "dead-end") {
        return outcome;
      }
      returnCount += 1;
    }
    return "dead-end";
  }

  return {
    solved: play(createInitialReadingPosition(board)) === "solved",
    placeCount,
    returnCount,
  };
}
