import {
  findPipePuzzleNeighborCell,
  getPipePuzzleSourceCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  getOppositePipeDirection,
  listPipeOpenings,
} from "@/games/pipe-puzzle/puzzle/pipe";

/** 隣どうしの両方の口が向き合った、つながっているマス。 */
export function listConnectedPipePuzzleCells(
  board: PipePuzzleBoard,
  turns: readonly number[],
  cellIndex: number,
): number[] {
  return listPipeOpenings(board.pipes[cellIndex]!, turns[cellIndex]!).flatMap(
    (direction) => {
      const neighbor = findPipePuzzleNeighborCell(board, cellIndex, direction);
      return neighbor !== null &&
        listPipeOpenings(board.pipes[neighbor]!, turns[neighbor]!).includes(
          getOppositePipeDirection(direction),
        )
        ? [neighbor]
        : [];
    },
  );
}

/** 水の出る所から、パイプを何本たどると水が届くか。届かないマスは `null`。マスの番号の順。 */
export function listPipePuzzleWaterSteps(
  board: PipePuzzleBoard,
  turns: readonly number[],
): readonly (number | null)[] {
  const steps = board.pipes.map((): number | null => null);
  let reached = [getPipePuzzleSourceCell(board)];
  for (let step = 0; reached.length > 0; step += 1) {
    for (const cellIndex of reached) {
      steps[cellIndex] = step;
    }
    reached = [
      ...new Set(
        reached.flatMap((cellIndex) =>
          listConnectedPipePuzzleCells(board, turns, cellIndex),
        ),
      ),
    ].filter((cellIndex) => steps[cellIndex] === null);
  }
  return steps;
}

export function isPipePuzzleSolved(
  board: PipePuzzleBoard,
  turns: readonly number[],
): boolean {
  return !listPipePuzzleWaterSteps(board, turns).includes(null);
}

/** 水の出る所から行き止まりまで、水の通るマスを順に並べた道。水の届かない行き止まりの道は無い。 */
export function listPipePuzzleWaterRoutes(
  board: PipePuzzleBoard,
  turns: readonly number[],
): number[][] {
  const steps = listPipePuzzleWaterSteps(board, turns);
  return steps.flatMap((step, endCell) => {
    if (board.pipes[endCell] !== "end" || !step) {
      return [];
    }
    const route = [endCell];
    for (let previous = step - 1; previous >= 0; previous -= 1) {
      route.unshift(
        listConnectedPipePuzzleCells(board, turns, route[0]!).find(
          (cellIndex) => steps[cellIndex] === previous,
        )!,
      );
    }
    return [route];
  });
}
