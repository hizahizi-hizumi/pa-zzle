import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { formatPegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
} from "@/games/peg-solitaire/puzzle/rules";
import {
  dragExample,
  goalActions,
  goalFigure,
  goalRuleExample,
  jumpRuleExample,
  operatePegSolitaireFigure,
  type PegSolitaireFigure,
  strandedExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";

function follow(
  figure: PegSolitaireFigure,
  actions: readonly PegSolitaireAction[],
): PegSolitaireFigure {
  return actions.reduce(operatePegSolitaireFigure, figure);
}

describe("遊び方の例", () => {
  const cases = [
    [
      "跳び方の例は、間のペグが消え、離れたペグはそのまま残る",
      jumpRuleExample,
      "..#.#",
    ],
    ["引く操作の例は、ペグが2つ先の穴へ移る", dragExample, "...#."],
    ["完成の例は、最後の1つになる", goalRuleExample, "..#.."],
    ["行き詰まりの例は、離れた2つが残る", strandedExample, "#...#"],
  ] as const;

  test.each(cases)(
    "手がかりのとおりに操作すると、%sこと",
    (_, { figure, hintActions }, expected) => {
      const { board, state } = follow(figure, hintActions);

      expect(formatPegSolitaireGrid({ board, pegs: state.pegs })).toEqual([
        expected,
      ]);
    },
  );

  test("行き詰まりの例の終わりは、どのペグも跳べないこと", () => {
    const { board, state } = follow(
      strandedExample.figure,
      strandedExample.hintActions,
    );

    const stuck = isPegSolitaireStuck(board, state.pegs);

    expect(stuck).toBe(true);
  });
});

describe("ゴールの盤面", () => {
  test("順に跳ぶと、最後の1つになること", () => {
    const { state } = follow(goalFigure, goalActions);

    const cleared = isPegSolitaireCleared(state.pegs);

    expect(cleared).toBe(true);
  });
});
