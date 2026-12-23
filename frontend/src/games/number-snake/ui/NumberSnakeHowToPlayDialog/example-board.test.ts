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
      "置いた数字と見えている数字を押す例",
      operationExamples.pressNumbers,
      { placed: { 4: null }, selectedNumber: 7 },
    ],
  ] as const;

  test.each(resultCases)(
    "%sを手がかりどおりに操作すると、本番の盤面と同じに変わること",
    (_, example, { placed, selectedNumber }) => {
      const session = operateAll(example, example.hints);

      expect(
        Object.entries(placed).map(([cellIndex]) => [
          cellIndex,
          session.puzzleState[Number(cellIndex)],
        ]),
      ).toEqual(Object.entries(placed));
      expect(session.selectedNumber).toBe(selectedNumber);
    },
  );

  test("1つ大きい数字が盤面にある7を置くと、1つ小さい6へ続くこと", () => {
    const session = operateAll(operationExamples.place, [
      { type: "select", number: 7 },
      { type: "press", cellIndex: 6 },
    ]);

    expect(session.selectedNumber).toBe(6);
  });

  test("空いているマスからなぞると、選んだ数字から順に置くこと", () => {
    const session = operateAll(operationExamples.place, [
      { type: "select", number: 5 },
      { type: "beginTrace", cellIndices: [4, 3, 6] },
    ]);

    expect(
      [4, 3, 6].map((cellIndex) => session.puzzleState[cellIndex]),
    ).toEqual([5, 6, 7]);
  });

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

      expect(
        cellIndices.map((cellIndex) => session.puzzleState[cellIndex]),
      ).toEqual(expected);
    },
  );

  test("なぞったまま指を戻すと、戻した分の数字が外れること", () => {
    const session = operateAll(operationExamples.traceToLarger, [
      { type: "beginTrace", cellIndices: [0, 4, 5] },
      { type: "extendTrace", cellIndices: [4] },
    ]);

    expect([4, 5].map((cellIndex) => session.puzzleState[cellIndex])).toEqual([
      2,
      null,
    ]);
  });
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

  test("見せる操作と違うマスに置くと消えること", () => {
    const session = operateAll(place, [{ type: "press", cellIndex: 1 }]);

    expect(findNumberSnakeExampleHintMark(place, session, false)).toBeNull();
  });

  const tracedCases = [
    ["なぞって", true, { pressCellIndex: 4, followingCellIndex: 5 }],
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
