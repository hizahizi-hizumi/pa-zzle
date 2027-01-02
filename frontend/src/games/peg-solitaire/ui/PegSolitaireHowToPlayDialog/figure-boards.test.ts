import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import { formatPegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  isPegSolitaireCleared,
  isPegSolitaireStuck,
} from "@/games/peg-solitaire/puzzle/rules";
import {
  connectedExample,
  dragExample,
  goalActions,
  goalFigure,
  jumpRuleExample,
  listPegSolitaireJumpTargets,
  operatePegSolitaireFigure,
  type PegSolitaireFigure,
  pressExample,
  strandedExample,
  stuckFigure,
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
      "跳び方の例は、上のペグを越えて跳び、そのペグが消える",
      jumpRuleExample,
      ["##.", ".#.", "..."],
    ],
    ["押す操作の例は、ペグが2つ先の穴へ移る", pressExample, ["..#."]],
    ["引く操作の例は、ペグが2つ先の穴へ移る", dragExample, ["..#."]],
    ["隣に並ぶ例は、最後の1つになる", connectedExample, ["..#.."]],
    ["離れて残る例は、離れた2つが残る", strandedExample, ["#...#"]],
  ] as const;

  test.each(cases)(
    "手がかりのとおりに操作すると、%sこと",
    (_, { figure, hintActions }, expected) => {
      const { board, state } = follow(figure, hintActions);

      expect(formatPegSolitaireGrid({ board, pegs: state.pegs })).toEqual(
        expected,
      );
    },
  );

  test("跳び方の例で指すペグは、上へ跳べて、斜めと、間にペグの無い右へは跳べないこと", () => {
    const targets = listPegSolitaireJumpTargets(jumpRuleExample.figure, 6);

    expect([...targets]).toEqual([
      [0, true],
      [2, false],
      [8, false],
    ]);
  });

  test("跳び方の例は、跳んだ後も行き詰まらないこと", () => {
    const { board, state } = follow(
      jumpRuleExample.figure,
      jumpRuleExample.hintActions,
    );

    const stuck = isPegSolitaireStuck(board, state.pegs);

    expect(stuck).toBe(false);
  });

  test("2つの例は、同じ並びから始まること", () => {
    const { figure } = connectedExample;

    expect(strandedExample.figure).toEqual(figure);
  });

  const stuckCases = [
    [
      "離れて残る例の終わり",
      follow(strandedExample.figure, strandedExample.hintActions),
    ],
    ["どのペグも跳べない図", stuckFigure],
  ] as const;

  test.each(stuckCases)("%sは、どのペグも跳べないこと", (_, figure) => {
    const stuck = isPegSolitaireStuck(figure.board, figure.state.pegs);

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
