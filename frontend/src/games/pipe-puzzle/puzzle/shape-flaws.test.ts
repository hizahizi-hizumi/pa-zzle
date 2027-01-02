import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  hasPipePuzzleShapeFlaw,
  isMismatchedWithNeighbors,
  type PipePuzzleShapeFlaw,
} from "@/games/pipe-puzzle/puzzle/shape-flaws";

const flaws = [
  "outside",
  "facing-ends",
  "loop",
] as const satisfies readonly PipePuzzleShapeFlaw[];

const cases = [
  ["全部つながった盤面", ["┌┐╷", "╵└┘"], []],
  ["盤面の外だけを向いた口のある盤面", ["╷│", "└┘"], ["outside"]],
  ["口の無い隣だけを向いた口のある盤面", ["╷╴", "└╴"], []],
  ["行き止まりどうしだけが向き合った盤面", ["╶╴", "╶╴"], ["facing-ends"]],
  ["輪だけの盤面", ["┌┐", "└┘"], ["loop"]],
] as const;

const parsedCases = cases.map(
  ([name, rows, expected]) =>
    [name, parsePipePuzzleGrid(rows), expected] as const,
);

describe("hasPipePuzzleShapeFlaw", () => {
  test.each(parsedCases)(
    "%sで、当たる形だけを言うこと",
    (_, { board, turns }, expected) => {
      const found = flaws.filter((flaw) =>
        hasPipePuzzleShapeFlaw(board, turns, flaw),
      );

      expect(found).toEqual(expected);
    },
  );
});

describe("isMismatchedWithNeighbors", () => {
  const centerCell = 1;
  const leftOnly = [0];
  const neighborCases = [
    ["両方が口を向けている", parsePipePuzzleGrid(["╶┐╷"]), leftOnly, false],
    ["隣だけが口を向けている", parsePipePuzzleGrid(["╶┌╷"]), leftOnly, true],
    ["どちらも口を向けていない", parsePipePuzzleGrid(["╷┌╷"]), leftOnly, false],
    ["自分だけが口を向けている", parsePipePuzzleGrid(["╷┐╷"]), leftOnly, true],
    ["見ない隣とだけ合わない", parsePipePuzzleGrid(["╷┐╷"]), [2], false],
  ] as const;

  test.each(neighborCases)(
    "%s形を判定すること",
    (_, { board, turns }, others, expected) => {
      const mismatched = isMismatchedWithNeighbors(
        board,
        turns,
        centerCell,
        others,
      );

      expect(mismatched).toBe(expected);
    },
  );
});
