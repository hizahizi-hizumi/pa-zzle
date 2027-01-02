import { createUnlockedPipePuzzleState } from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  hasPipePuzzleFigureFlaw,
  type PipePuzzleFigureFlaw,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-flaws";

const flaws = [
  "outside",
  "unanswered",
  "facing-ends",
  "loop",
] as const satisfies readonly PipePuzzleFigureFlaw[];

const cases = [
  ["全部つながった図", ["┌┐╷", "╵└┘"], []],
  ["盤面の外だけを向いた口のある図", ["╷│", "└┘"], ["outside"]],
  ["口の無い隣だけを向いた口のある図", ["╷╴", "└╴"], ["unanswered"]],
  ["行き止まりどうしだけが向き合った図", ["╶╴", "╶╴"], ["facing-ends"]],
  ["輪だけの図", ["┌┐", "└┘"], ["loop"]],
] as const;

describe("hasPipePuzzleFigureFlaw", () => {
  test.each(cases)("%sで、当たる形だけを言うこと", (_, rows, expected) => {
    const { board, turns } = parsePipePuzzleGrid(rows);
    const figure = { board, boardState: createUnlockedPipePuzzleState(turns) };

    const found = flaws.filter((flaw) => hasPipePuzzleFigureFlaw(figure, flaw));

    expect(found).toEqual(expected);
  });
});
