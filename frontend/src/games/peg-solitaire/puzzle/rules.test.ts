import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  findPegSolitaireJump,
  isPegSolitaireCleared,
  isPegSolitaireStuck,
  listPegSolitaireJumps,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

/** 3つの穴の組を全部調べ、定義の文のとおりに跳べるかを確かめる。 */
function listJumpsByDefinition(pegs: PegSolitairePegs): PegSolitaireJump[] {
  const { holes } = pegSolitaireCrossBoard;
  return holes.flatMap((start, from) =>
    holes.flatMap((middle, over) =>
      holes.flatMap((end, to) => {
        const inLine =
          (start.row === end.row &&
            Math.abs(start.column - end.column) === 2) ||
          (start.column === end.column && Math.abs(start.row - end.row) === 2);
        const between =
          middle.row * 2 === start.row + end.row &&
          middle.column * 2 === start.column + end.column;
        return inLine && between && pegs[from] && pegs[over] && !pegs[to]
          ? [{ from, over, to }]
          : [];
      }),
    ),
  );
}

function sortJumps(jumps: readonly PegSolitaireJump[]): string[] {
  return jumps.map(({ from, over, to }) => `${from}-${over}-${to}`).sort();
}

describe("listPegSolitaireJumps", () => {
  const random = createProblemSeededRandom("peg-solitaire-rules");
  const pegDensities = [0.1, 0.3, 0.5, 0.7, 0.9];
  const randomPegs = pegDensities.flatMap((density) =>
    Array.from({ length: 4 }, () =>
      pegSolitaireCrossBoard.holes.map(() => random() < density),
    ),
  );

  const pegsAroundEmptyCenter = pegSolitaireCrossBoard.holes.map(
    ({ row, column }) => row !== 3 || column !== 3,
  );

  test("どの並びでも、3つの穴の組を全部調べた結果と一致すること", () => {
    const listed = randomPegs.map((pegs) =>
      sortJumps(listPegSolitaireJumps(pegSolitaireCrossBoard, pegs)),
    );

    expect(listed).toEqual(
      randomPegs.map((pegs) => sortJumps(listJumpsByDefinition(pegs))),
    );
  });

  test("空いた真ん中へは、上下左右の4つのペグが跳べること", () => {
    const jumps = listPegSolitaireJumps(
      pegSolitaireCrossBoard,
      pegsAroundEmptyCenter,
    );

    expect(jumps).toHaveLength(4);
    expect(new Set(jumps.map(({ to }) => to)).size).toBe(1);
  });
});

describe("findPegSolitaireJump", () => {
  /** 穴の番号は、左上から右へ数える。 */
  const cases = [
    {
      name: "隣のペグの先の空いた穴へは跳べる",
      grid: parsePegSolitaireGrid(["##."]),
      to: 2,
      expected: { from: 0, over: 1, to: 2 },
    },
    {
      name: "跳び越すペグが無いと跳べない",
      grid: parsePegSolitaireGrid(["#.."]),
      to: 2,
      expected: null,
    },
    {
      name: "ペグの無い穴からは跳べない",
      grid: parsePegSolitaireGrid([".#."]),
      to: 2,
      expected: null,
    },
    {
      name: "ペグのある穴へは跳べない",
      grid: parsePegSolitaireGrid(["###"]),
      to: 2,
      expected: null,
    },
    {
      name: "2つより遠い穴へは跳べない",
      grid: parsePegSolitaireGrid(["##.."]),
      to: 3,
      expected: null,
    },
    {
      name: "斜めの穴へは跳べない",
      grid: parsePegSolitaireGrid(["#..", ".#.", "..."]),
      to: 8,
      expected: null,
    },
    {
      name: "行の端をまたいでは跳べない",
      grid: parsePegSolitaireGrid(["..#", "#.."]),
      from: 2,
      to: 4,
      expected: null,
    },
  ];

  test.each(cases)(
    "$nameと答えること",
    ({ grid: { board, pegs }, from = 0, to, expected }) => {
      const jump = findPegSolitaireJump(board, pegs, from, to);

      expect(jump).toEqual(expected);
    },
  );
});

describe("盤の終わり方", () => {
  const cases = [
    {
      name: "ペグが1つ残った",
      grid: parsePegSolitaireGrid(["..#.."]),
      expected: { cleared: true, stuck: false },
    },
    {
      name: "離れた2つが残った",
      grid: parsePegSolitaireGrid(["#...#"]),
      expected: { cleared: false, stuck: true },
    },
    {
      name: "跳べる2つが残った",
      grid: parsePegSolitaireGrid(["##..."]),
      expected: { cleared: false, stuck: false },
    },
    {
      name: "隣り合うが、先の穴が無い2つが残った",
      grid: parsePegSolitaireGrid(["##"]),
      expected: { cleared: false, stuck: true },
    },
  ];

  test.each(cases)(
    "$name盤を見分けること",
    ({ grid: { board, pegs }, expected }) => {
      const ending = {
        cleared: isPegSolitaireCleared(pegs),
        stuck: isPegSolitaireStuck(board, pegs),
      };

      expect(ending).toEqual(expected);
    },
  );
});
