import { operatePegSolitaireBoard } from "@/games/peg-solitaire/puzzle/board-operation";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

/** 穴の番号は左から 0〜4。 */
const { board, pegs } = parsePegSolitaireGrid(["##..#"]);
const { pegs: jumpedPegs } = parsePegSolitaireGrid(["..#.#"]);
const jump = { from: 0, over: 1, to: 2 };

describe("operatePegSolitaireBoard", () => {
  const pressCases = [
    [
      "選んでいないときに、ペグを押すと選ぶ",
      { selected: null, holeIndex: 0 },
      { selected: 0, operation: { type: "peg-selected", holeIndex: 0 } },
    ],
    [
      "跳べないペグも、押すと選ぶ",
      { selected: null, holeIndex: 4 },
      { selected: 4, operation: { type: "peg-selected", holeIndex: 4 } },
    ],
    [
      "別のペグを押すと選び直す",
      { selected: 0, holeIndex: 1 },
      { selected: 1, operation: { type: "peg-selected", holeIndex: 1 } },
    ],
    [
      "選んだペグを押すと選ぶのをやめる",
      { selected: 0, holeIndex: 0 },
      { selected: null, operation: { type: "peg-deselected", holeIndex: 0 } },
    ],
    [
      "跳べない穴を押すと、選んだまま断る",
      { selected: 0, holeIndex: 3 },
      { selected: 0, operation: { type: "rejected", from: 0, to: 3 } },
    ],
  ] as const;

  test.each(pressCases)(
    "%sこと",
    (_, { selected, holeIndex }, { selected: nextSelected, operation }) => {
      const change = operatePegSolitaireBoard(
        board,
        { pegs, selectedHoleIndex: selected },
        { type: "press", holeIndex },
      );

      expect(change).toEqual({
        state: { pegs, selectedHoleIndex: nextSelected },
        operation,
      });
    },
  );

  const jumpCases = [
    ["ペグを選んで跳べる穴を押す", 0, { type: "press", holeIndex: 2 }, false],
    [
      "ペグを引いて跳べる穴で離す",
      null,
      { type: "drop", from: 0, to: 2 },
      true,
    ],
    [
      "別のペグを選んだまま、ペグを引いて跳べる穴で離す",
      4,
      { type: "drop", from: 0, to: 2 },
      true,
    ],
  ] as const;

  test.each(jumpCases)(
    "%sと、跳ばして選ぶのをやめること",
    (_, selectedHoleIndex, action, dragged) => {
      const change = operatePegSolitaireBoard(
        board,
        { pegs, selectedHoleIndex },
        action,
      );

      expect(change).toEqual({
        state: { pegs: jumpedPegs, selectedHoleIndex: null },
        operation: { type: "jumped", jump, dragged },
      });
    },
  );

  const returnCases = [
    ["盤の外", null, null],
    ["元の穴", 0, null],
    ["跳べない穴", 3, 3],
    ["別のペグの上", 4, 4],
  ] as const;

  test.each(returnCases)(
    "引いたペグを%sで離すと、元の穴へ戻し、跳べなかった先の穴があれば知らせること",
    (_, to, refusedBy) => {
      const change = operatePegSolitaireBoard(
        board,
        { pegs, selectedHoleIndex: null },
        { type: "drop", from: 0, to },
      );

      expect(change).toEqual({
        state: { pegs, selectedHoleIndex: null },
        operation: { type: "returned", holeIndex: 0, refusedBy },
      });
    },
  );

  test("別のペグを選んだまま、引いたペグを跳べない所で離すと、選ぶのもやめること", () => {
    const change = operatePegSolitaireBoard(
      board,
      { pegs, selectedHoleIndex: 4 },
      { type: "drop", from: 0, to: null },
    );

    expect(change).toEqual({
      state: { pegs, selectedHoleIndex: null },
      operation: { type: "returned", holeIndex: 0, refusedBy: null },
    });
  });

  const stuckCases = [
    ["ペグを押しても", { type: "press", holeIndex: 2 }],
    ["ペグを引いて離しても", { type: "drop", from: 2, to: 3 }],
  ] as const;

  test.each(stuckCases)(
    "どのペグも跳べない盤では、%s、何も起きないこと",
    (_, action) => {
      const change = operatePegSolitaireBoard(
        board,
        { pegs: jumpedPegs, selectedHoleIndex: null },
        action,
      );

      expect(change).toBeNull();
    },
  );

  const ignoredCases = [
    [
      "選んでいないときに、空いた穴を押した",
      null,
      { type: "press", holeIndex: 2 },
    ],
    ["盤に無い穴を押した", 0, { type: "press", holeIndex: 5 }],
    ["ペグの無い穴から引いた", null, { type: "drop", from: 2, to: 0 }],
  ] as const;

  test.each(ignoredCases)(
    "%s操作では、何も起きないこと",
    (_, selected, action) => {
      const change = operatePegSolitaireBoard(
        board,
        { pegs, selectedHoleIndex: selected },
        action,
      );

      expect(change).toBeNull();
    },
  );
});
