import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  listPipeOpenings,
  type PipeDirection,
} from "@/games/pipe-puzzle/puzzle/pipe";

describe("parsePipePuzzleGrid", () => {
  test("罫線の並びから、盤の大きさと、罫線と同じ向きの口を読むこと", () => {
    const { board, turns } = parsePipePuzzleGrid(["╵╶╷╴│─└", "┌┐┘├┬┤┴"]);
    const openings = board.pipes.map(
      (kind, cellIndex) => new Set(listPipeOpenings(kind, turns[cellIndex]!)),
    );

    const expected: PipeDirection[][] = [
      ["up"],
      ["right"],
      ["down"],
      ["left"],
      ["up", "down"],
      ["left", "right"],
      ["up", "right"],
      ["right", "down"],
      ["down", "left"],
      ["left", "up"],
      ["up", "right", "down"],
      ["right", "down", "left"],
      ["down", "left", "up"],
      ["left", "up", "right"],
    ];

    expect(board).toMatchObject({ columns: 7, rows: 2 });
    expect(openings).toEqual(expected.map((directions) => new Set(directions)));
  });

  const invalidGrids = [
    ["行が無い", []],
    ["行の長さが違う", ["╶╴", "╶"]],
    ["四方に開いた十字がある", ["┼╴"]],
  ] as const;

  test.each(invalidGrids)("%s並びを拒否すること", (_, rows) => {
    const act = () => parsePipePuzzleGrid(rows);

    expect(act).toThrow("Invalid Pipe Puzzle grid");
  });
});
