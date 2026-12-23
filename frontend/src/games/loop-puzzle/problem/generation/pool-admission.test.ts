import { LINE } from "@/games/loop-puzzle/problem/generation/basic-reading";
import {
  expertReadings,
  LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
  solveUniqueLoopPuzzle,
} from "@/games/loop-puzzle/problem/generation/human-solver";
import {
  countLoopPuzzleLoopDifference,
  findLoopPuzzleAdmissionRejection,
  measureLoopPuzzleMargin,
  measureLoopPuzzleZeroGroup,
  readLoopPuzzleEnclosedCells,
} from "@/games/loop-puzzle/problem/generation/pool-admission";
import { createLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import researchCases from "@/games/loop-puzzle/problem/generation/research-supply-cases.json";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { countLoopPuzzleEdges } from "@/games/loop-puzzle/puzzle/grid";

const cases = researchCases.cases.map(({ rows, ...expected }) => {
  const board = parseLoopPuzzleBoard(rows);
  const solution =
    solveUniqueLoopPuzzle(createLoopPuzzleReadingBoard(board), {
      readings: expertReadings,
      lookaheadDepth: LOOP_PUZZLE_MAXIMUM_LOOKAHEAD_DEPTH,
    }) ?? new Uint8Array(countLoopPuzzleEdges(board));
  return {
    name: rows.join("/"),
    board,
    enclosed: readLoopPuzzleEnclosedCells(board, solution),
    expected,
  };
});

describe("調査の期待値の盤面", () => {
  test.each(cases)(
    "輪の位置・0 の固まり・囲む割合が調査と一致すること（$name）",
    ({ board, enclosed, expected }) => {
      const measured = {
        margin: measureLoopPuzzleMargin(board, enclosed),
        zeroGroupSize: measureLoopPuzzleZeroGroup(board),
        enclosedRatio: enclosed.filter(Boolean).length / enclosed.length,
      };

      expect(measured).toEqual({
        margin: expected.margin,
        zeroGroupSize: expected.zeroGroupSize,
        enclosedRatio: expect.closeTo(expected.enclosedRatio, 5),
      });
    },
  );

  test("並んだ順に見ると、採るか外すかと外す理由が調査と一致すること", () => {
    const admitted: (typeof cases)[number][] = [];

    const rejections = cases.map(function decide(candidate) {
      const { board, enclosed } = candidate;
      const sameSize = admitted.filter(
        (other) =>
          other.board.columns === board.columns &&
          other.board.rows === board.rows,
      );
      const rejection = findLoopPuzzleAdmissionRejection(
        board,
        enclosed,
        sameSize.map((other) => other.enclosed),
      );
      if (rejection === null) {
        admitted.push(candidate);
      }
      return rejection;
    });

    expect(rejections).toEqual(cases.map(({ expected }) => expected.rejection));
  });
});

describe("readLoopPuzzleEnclosedCells", () => {
  const grid = { columns: 3, rows: 1 };
  /** 横の辺は 0〜5、縦の辺は 6〜9。左右の2マスを、別々に囲む。 */
  const outlinedEdges = [0, 3, 6, 7, 2, 5, 8, 9];
  const solution = Uint8Array.from(
    { length: countLoopPuzzleEdges(grid) },
    (_, edge) => (outlinedEdges.includes(edge) ? LINE : 0),
  );

  test("離れて囲んだマスだけを返すこと", () => {
    const enclosed = readLoopPuzzleEnclosedCells(grid, solution);

    expect(enclosed).toEqual([true, false, true]);
  });
});

describe("countLoopPuzzleLoopDifference", () => {
  const grid = { columns: 2, rows: 2 };

  test.each([
    [
      "左右に反転した",
      [true, false, false, false],
      [false, true, false, false],
      0,
    ],
    ["180度回した", [true, true, true, false], [false, true, true, true], 0],
    [
      "1マス多く囲む",
      [true, false, false, false],
      [true, true, false, false],
      1,
    ],
  ])("%s 輪との違いを数えること", (_, enclosed, other, expected) => {
    const difference = countLoopPuzzleLoopDifference(grid, enclosed, other);

    expect(difference).toBe(expected);
  });
});
