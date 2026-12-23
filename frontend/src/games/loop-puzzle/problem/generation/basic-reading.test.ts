import {
  applyLoopPuzzleBasicReading,
  CROSS,
  inspectClosedLoops,
  LINE,
  type LoopPuzzleReadingMarks,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

function drawLines(rows: readonly string[], lines: readonly number[]) {
  const board = parseLoopPuzzleReadingBoard(rows);
  const marks: LoopPuzzleReadingMarks = new Uint8Array(board.grid.edgeCount);
  for (const edge of lines) {
    marks[edge] = LINE;
  }
  return { board, marks };
}

function read(rows: readonly string[], lines: readonly number[] = []) {
  const { board, marks } = drawLines(rows, lines);
  return { result: applyLoopPuzzleBasicReading(board, marks), marks };
}

function inspectAroundFirstEdge(
  rows: readonly string[],
  lines: readonly number[],
) {
  const { board, marks } = drawLines(rows, lines);
  return inspectClosedLoops(board, marks, [0]);
}

describe("applyLoopPuzzleBasicReading", () => {
  test("0 のまわりを全部 × にし、行き先の無くなった点の辺も × にすること", () => {
    // 横の辺は 0〜3、縦の辺は 4〜6。
    const { result, marks } = read(["0."]);

    expect(result.status).toBe("settled");
    expect(Array.from(marks)).toEqual(Array(7).fill(CROSS));
  });

  test.each([
    ["数字より線が多い盤面", ["1."], [0, 4]],
    ["線が3本集まる盤面", ["..", ".."], [0, 1, 7]],
  ])("%s を行き詰まりとすること", (_, rows, lines) => {
    const { result } = read(rows, lines);

    expect(result.status).toBe("contradiction");
  });

  test("決まった線で1つの輪が閉じ、数字も合ったら完成とすること", () => {
    // 横の辺は 0〜5、縦の辺は 6〜11。上の2マスを囲む輪の、左の1本だけが足りない。
    const { result, marks } = read(["3.", ".1"], [0, 1, 8, 3, 2]);

    expect(result.status).toBe("solved");
    expect(marks[6]).toBe(LINE);
  });
});

describe("inspectClosedLoops", () => {
  // 横の辺は 0〜5、縦の辺は 6〜11。左上のマスの4辺は 0・7・2・6。
  test.each([
    ["数字も合う1つの輪", ["..", ".."], [0, 7, 2, 6], "solved"],
    ["数字の合わない輪", ["..", ".1"], [0, 7, 2, 6], "contradiction"],
    ["枝のある輪", ["..", ".."], [0, 7, 2, 6, 1], "contradiction"],
    ["まだ閉じていない線", ["..", ".."], [0, 7, 2, 1], "open"],
  ])("%s を見分けること", (_, rows, lines, expected) => {
    const state = inspectAroundFirstEdge(rows, lines);

    expect(state).toBe(expected);
  });
});
