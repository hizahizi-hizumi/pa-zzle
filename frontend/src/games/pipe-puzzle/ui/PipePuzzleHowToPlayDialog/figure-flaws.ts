import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  getOppositePipeDirection,
  listPipeOpenings,
  type PipeDirection,
} from "@/games/pipe-puzzle/puzzle/pipe";
import type { PipePuzzleFigureState } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";

/**
 * このままでは全部に水が届かない形。
 * - `outside`: 盤面の外を向いた口がある。
 * - `unanswered`: 隣のパイプを向いているのに、隣から向き合う口の無い口がある。
 * - `facing-ends`: 行き止まりどうしが向き合っている。
 * - `loop`: つながったパイプが輪になっている。
 */
export type PipePuzzleFigureFlaw =
  | "outside"
  | "unanswered"
  | "facing-ends"
  | "loop";

type FigureOpening = {
  cellIndex: number;
  /** 盤面の外を向いていれば `null`。 */
  neighbor: number | null;
  answered: boolean;
};

function hasOpening(
  { pipes }: PipePuzzleBoard,
  turns: readonly number[],
  cellIndex: number,
  direction: PipeDirection,
): boolean {
  return listPipeOpenings(pipes[cellIndex]!, turns[cellIndex]!).includes(
    direction,
  );
}

function listFigureOpenings({
  board,
  boardState: { turns },
}: PipePuzzleFigureState): FigureOpening[] {
  return board.pipes.flatMap((kind, cellIndex) =>
    listPipeOpenings(kind, turns[cellIndex]!).map((direction) => {
      const neighbor = findPipePuzzleNeighborCell(board, cellIndex, direction);
      return {
        cellIndex,
        neighbor,
        answered:
          neighbor !== null &&
          hasOpening(
            board,
            turns,
            neighbor,
            getOppositePipeDirection(direction),
          ),
      };
    }),
  );
}

/** つながりの端にあるパイプを除き続けて、残るパイプがあるか。 */
function hasLoop(connections: readonly FigureOpening[]): boolean {
  const trimmed = connections.filter(
    ({ cellIndex, neighbor }) =>
      connections.filter((other) => other.cellIndex === cellIndex).length > 1 &&
      connections.filter((other) => other.cellIndex === neighbor).length > 1,
  );
  return trimmed.length === connections.length
    ? connections.length > 0
    : hasLoop(trimmed);
}

export function hasPipePuzzleFigureFlaw(
  figure: PipePuzzleFigureState,
  flaw: PipePuzzleFigureFlaw,
): boolean {
  const { pipes } = figure.board;
  const openings = listFigureOpenings(figure);
  switch (flaw) {
    case "outside":
      return openings.some(({ neighbor }) => neighbor === null);
    case "unanswered":
      return openings.some(
        ({ neighbor, answered }) => neighbor !== null && !answered,
      );
    case "facing-ends":
      return openings.some(
        ({ cellIndex, neighbor, answered }) =>
          answered && pipes[cellIndex] === "end" && pipes[neighbor!] === "end",
      );
    case "loop":
      return hasLoop(openings.filter(({ answered }) => answered));
  }
}
