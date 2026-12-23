import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import type { NumberSnakeSession } from "@/games/number-snake/session/session";
import {
  createNumberSnakeExampleSession,
  findNumberSnakeExampleHintMark,
  type NumberSnakeExampleOperation,
  operateNumberSnakeExample,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import {
  type NumberSnakeExampleDefinition,
  operationExamples,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

function operateAll(
  example: NumberSnakeExampleDefinition,
  operations: readonly NumberSnakeExampleOperation[],
): NumberSnakeSession {
  return operations.reduce(
    operateNumberSnakeExample,
    createNumberSnakeExampleSession(example),
  );
}

describe("操作のタブの例", () => {
  const resultCases = [
    [
      "数字を選んで続けて置く例",
      operationExamples.place,
      { placed: { 4: 5, 3: 6 }, selectedNumber: 7 },
    ],
    [
      "置いた数字を外す例",
      operationExamples.remove,
      { placed: { 4: null }, selectedNumber: 5 },
    ],
    [
      "見えている数字から選ぶ例",
      operationExamples.selectNext,
      { placed: {}, selectedNumber: 6 },
    ],
  ] as const;

  test.each(resultCases)(
    "%sを手がかりどおりに操作すると、本番の盤面と同じに変わること",
    (_, example, { placed, selectedNumber }) => {
      const session = operateAll(example, example.hints);

      const changed = Object.keys(placed).map((cellIndex) => [
        cellIndex,
        session.puzzleState[Number(cellIndex)],
      ]);

      expect(changed).toEqual(Object.entries(placed));
      expect(session.selectedNumber).toBe(selectedNumber);
    },
  );

  const directionCases = [
    ["1つ小さい数字を選んでから", 5, 5],
    ["ほかの数字を選んだまま", 8, 7],
  ] as const;

  test.each(directionCases)(
    "前後とも置いていない数字から、%sなぞると、その向きの数字を置くこと",
    (_, selectedNumber, expected) => {
      const session = operateAll(
        {
          board: parseNumberSnakeBoard(["1 . .", ". 6 .", ". . 9"]),
          numbers: parseNumberSnakeNumbers(["1 . .", ". 6 .", ". . 9"]),
          hints: [],
        },
        [
          { type: "select", number: selectedNumber },
          { type: "beginTrace", cellIndices: [4, 1] },
        ],
      );

      expect(session.puzzleState[1]).toBe(expected);
    },
  );

  const traceCases = [
    ["小さい数字から", operationExamples.traceToLarger, [1, 2, 3, 4]],
    ["大きい数字から", operationExamples.traceToSmaller, [9, 8, 7, 6]],
  ] as const;

  test.each(traceCases)(
    "%sなぞる例で、なぞったマスへ続く数字を順に置くこと",
    (_, example, expected) => {
      const { cellIndices } = example.hints[0];
      const session = operateAll(example, [
        { type: "beginTrace", cellIndices: cellIndices.slice(0, 2) },
        { type: "extendTrace", cellIndices: cellIndices.slice(2) },
        { type: "endTrace" },
      ]);

      const traced = cellIndices.map(
        (cellIndex) => session.puzzleState[cellIndex],
      );

      expect(traced).toEqual(expected);
    },
  );
});

describe("findNumberSnakeExampleHintMark", () => {
  const { place, traceToLarger } = operationExamples;

  test("操作が進むと次に押す所へ移り、見せ終えると消えること", () => {
    const marks = [0, 1, 2, 3].map((count) => {
      const session = operateAll(place, place.hints.slice(0, count));
      const mark = findNumberSnakeExampleHintMark(place, session, false);
      return mark && [mark.pressNumber, mark.pressCellIndex];
    });

    expect(marks).toEqual([[5, null], [null, 4], [null, 3], null]);
  });

  const pressCases = [
    ["置いた数字を外す例", operationExamples.remove, 4],
    ["見えている数字から選ぶ例", operationExamples.selectNext, 4],
  ] as const;

  test.each(pressCases)(
    "%sで、始めに押す数字を示し、押すと消えること",
    (_, example, cellIndex) => {
      const marks = [0, 1].map((count) =>
        findNumberSnakeExampleHintMark(
          example,
          operateAll(example, example.hints.slice(0, count)),
          false,
        ),
      );

      expect(marks.map((mark) => mark?.pressCellIndex ?? null)).toEqual([
        cellIndex,
        null,
      ]);
    },
  );

  test("見せる操作と違うマスに置くと消えること", () => {
    const session = operateAll(place, [{ type: "press", cellIndex: 1 }]);

    const mark = findNumberSnakeExampleHintMark(place, session, false);

    expect(mark).toBeNull();
  });

  const tracedCases = [
    ["なぞって", true, { pressCellIndex: 4, followingCellIndex: 1 }],
    ["押して", false, null],
  ] as const;

  test.each(tracedCases)(
    "なぞる例で%s2を置いた後は、なぞったときだけ次のマスを示すこと",
    (_, traced, expected) => {
      const session = operateAll(traceToLarger, [
        { type: "beginTrace", cellIndices: [0, 4] },
      ]);

      const mark = findNumberSnakeExampleHintMark(
        traceToLarger,
        session,
        traced,
      );

      expect(mark).toEqual(expected && { ...expected, pressNumber: null });
    },
  );
});
