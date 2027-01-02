import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  hasPipePuzzleShapeFlaw,
  type PipePuzzleShapeFlaw,
} from "@/games/pipe-puzzle/puzzle/shape-flaws";

const flaws = [
  "outside",
  "unanswered",
  "facing-ends",
  "loop",
] as const satisfies readonly PipePuzzleShapeFlaw[];

const cases = [
  ["全部つながった盤面", ["┌┐╷", "╵└┘"], []],
  ["盤面の外だけを向いた口のある盤面", ["╷│", "└┘"], ["outside"]],
  ["口の無い隣だけを向いた口のある盤面", ["╷╴", "└╴"], ["unanswered"]],
  ["行き止まりどうしだけが向き合った盤面", ["╶╴", "╶╴"], ["facing-ends"]],
  ["輪だけの盤面", ["┌┐", "└┘"], ["loop"]],
] as const;

describe("hasPipePuzzleShapeFlaw", () => {
  test.each(cases)("%sで、当たる形だけを言うこと", (_, rows, expected) => {
    const { board, turns } = parsePipePuzzleGrid(rows);

    const found = flaws.filter((flaw) =>
      hasPipePuzzleShapeFlaw(board, turns, flaw),
    );

    expect(found).toEqual(expected);
  });
});
