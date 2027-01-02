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

  test("どの並びでも、3つの穴の組を全部調べた結果と一致すること", () => {
    const listed = randomPegs.map((pegs) =>
      sortJumps(listPegSolitaireJumps(pegSolitaireCrossBoard, pegs)),
    );

    expect(listed).toEqual(
      randomPegs.map((pegs) => sortJumps(listJumpsByDefinition(pegs))),
    );
  });

  test("空いた真ん中へは、上下左右の4つのペグが跳べること", () => {
    const pegs = pegSolitaireCrossBoard.holes.map(
      ({ row, column }) => row !== 3 || column !== 3,
    );

    const jumps = listPegSolitaireJumps(pegSolitaireCrossBoard, pegs);

    expect(jumps).toHaveLength(4);
    expect(new Set(jumps.map(({ to }) => to)).size).toBe(1);
  });
});

describe("findPegSolitaireJump", () => {
  /** 穴の番号は、上の行が 0〜3、下の行が 4〜7。 */
  const { board, pegs } = parsePegSolitaireGrid(["##..", ".#.#"]);
  const cases = [
    ["隣のペグの先の空いた穴へは跳べる", 0, 2, { from: 0, over: 1, to: 2 }],
    ["跳び越すペグが無いと跳べない", 7, 5, null],
    ["2つより遠い穴へは跳べない", 0, 3, null],
    ["斜めの穴へは跳べない", 0, 6, null],
    ["ペグの無い穴からは跳べない", 2, 0, null],
    ["行の端をまたいでは跳べない", 3, 5, null],
  ] as const;

  test.each(cases)("%sと答えること", (_, from, to, expected) => {
    const jump = findPegSolitaireJump(board, pegs, from, to);

    expect(jump).toEqual(expected);
  });
});

describe("盤の終わり方", () => {
  const cases = [
    ["ペグが1つ残った", "..#..", { cleared: true, stuck: false }],
    ["離れた2つが残った", "#...#", { cleared: false, stuck: true }],
    ["跳べる2つが残った", "##...", { cleared: false, stuck: false }],
    [
      "隣り合うが、先の穴が無い2つが残った",
      "##",
      { cleared: false, stuck: true },
    ],
  ] as const;

  test.each(cases)("%s盤を見分けること", (_, row, expected) => {
    const { board, pegs } = parsePegSolitaireGrid([row]);

    const ending = {
      cleared: isPegSolitaireCleared(pegs),
      stuck: isPegSolitaireStuck(board, pegs),
    };

    expect(ending).toEqual(expected);
  });
});
