import { countPegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import {
  formatPegSolitaireGrid,
  parsePegSolitaireGrid,
} from "@/games/peg-solitaire/puzzle/grid-notation";
import { listPegSolitaireJumps } from "@/games/peg-solitaire/puzzle/rules";
import {
  applyPegSolitaireJump,
  revertPegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/transitions";
import { createProblemSeededRandom } from "@/games/problem-seed";

const random = createProblemSeededRandom("peg-solitaire-transitions");
const jumpedCases = Array.from({ length: 4 }, () =>
  pegSolitaireCrossBoard.holes.map(() => random() < 0.5),
).flatMap((pegs) =>
  listPegSolitaireJumps(pegSolitaireCrossBoard, pegs).map((jump) => ({
    pegs,
    jump,
    jumped: applyPegSolitaireJump(pegs, jump),
  })),
);

describe("applyPegSolitaireJump", () => {
  const { board, pegs: initialPegs } = parsePegSolitaireGrid(["##.#"]);

  test("跳んだペグを先の穴へ移し、跳び越したペグを消すこと", () => {
    const jumped = applyPegSolitaireJump(initialPegs, {
      from: 0,
      over: 1,
      to: 2,
    });

    expect(formatPegSolitaireGrid({ board, pegs: jumped })).toEqual(["..##"]);
  });

  test("どの手でも、ペグがちょうど1つ減ること", () => {
    const removedCounts = jumpedCases.map(
      ({ pegs, jumped }) =>
        countPegSolitairePegs(pegs) - countPegSolitairePegs(jumped),
    );

    expect(new Set(removedCounts)).toEqual(new Set([1]));
  });
});

describe("revertPegSolitaireJump", () => {
  test("どの手でも、跳ぶ前の並びに戻すこと", () => {
    const reverted = jumpedCases.map(({ jump, jumped }) =>
      revertPegSolitaireJump(jumped, jump),
    );

    expect(reverted).toEqual(jumpedCases.map(({ pegs }) => pegs));
  });
});
