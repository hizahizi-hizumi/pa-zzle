import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";

/**
 * ```
 * . . . .
 * L . . .
 * . . . .
 * . . . ~
 * ```
 */
const board = parseFleetPuzzleBoard("4x4|211|1201|2101|....L..........~");
const initialMarks = createInitialFleetPuzzleMarks(board);

function listChanges(before: FleetPuzzleMarks, after: FleetPuzzleMarks) {
  return after.flatMap((mark, cellIndex) =>
    mark === before[cellIndex] ? [] : [[cellIndex, mark]],
  );
}

describe("paintFleetPuzzleStroke", () => {
  const marks = initialMarks.with(1, "ship").with(2, "water").with(3, "ship");

  const pressCases = [
    ["空白を船", 0, "ship"],
    ["船を海", 1, "water"],
    ["海を空白", 2, null],
  ] as const;

  test.each(pressCases)(
    "1マスだけなら %s に進めること",
    (_, cellIndex, expected) => {
      const result = paintFleetPuzzleStroke(board, marks, [cellIndex]);

      expect(listChanges(marks, result)).toEqual([[cellIndex, expected]]);
    },
  );

  const strokeCases = [
    ["空白から始めると、空白だけを船にする", [0, 1, 2, 3], [[0, "ship"]]],
    [
      "置いた船から始めると、始めの船と空白を海にする",
      [1, 5, 9, 13],
      [
        [1, "water"],
        [5, "water"],
        [9, "water"],
        [13, "water"],
      ],
    ],
    ["置いた海から始めると、海だけを空白にする", [2, 1, 0], [[2, null]]],
    [
      "見えている船から始めると、空白だけを船にする",
      [4, 5, 6, 7],
      [
        [5, "ship"],
        [6, "ship"],
        [7, "ship"],
      ],
    ],
    [
      "見えている海から始めると、空白だけを海にする",
      [15, 11, 7, 3],
      [
        [7, "water"],
        [11, "water"],
      ],
    ],
    [
      "見えている船を通っても、見えている船は変えない",
      [0, 4, 8],
      [
        [0, "ship"],
        [8, "ship"],
      ],
    ],
    [
      "見えている海を通っても、見えている海は変えない",
      [2, 3, 7, 11, 15],
      [[2, null]],
    ],
  ] as const;

  test.each(strokeCases)("%s こと", (_, cellIndices, expected) => {
    const result = paintFleetPuzzleStroke(board, marks, cellIndices);

    expect(listChanges(marks, result)).toEqual(expected);
  });

  describe("置いた船が続いている場合", () => {
    const connectedCases = [
      [
        "途切れずに続く船を海にし、空白を挟んで離れた船は残す",
        initialMarks.with(8, "ship").with(9, "ship").with(11, "ship"),
        [8, 9, 10, 11],
        [
          [8, "water"],
          [9, "water"],
          [10, "water"],
        ],
      ],
      [
        "見えている船を挟んで続く船も海にし、見えている船は残す",
        initialMarks.with(0, "ship").with(8, "ship"),
        [0, 4, 8, 12],
        [
          [0, "water"],
          [8, "water"],
          [12, "water"],
        ],
      ],
    ] as const;

    test.each(connectedCases)(
      "%s こと",
      (_, connectedMarks, cellIndices, expected) => {
        const result = paintFleetPuzzleStroke(
          board,
          connectedMarks,
          cellIndices,
        );

        expect(listChanges(connectedMarks, result)).toEqual(expected);
      },
    );
  });

  const unchangedCases = [
    ["見えている船を押すこと", [4]],
    ["見えている海を押すこと", [15]],
    ["どのマスも通らないなぞり", []],
  ] as const;

  test.each(unchangedCases)(
    "%s では、同じ盤面をそのまま返すこと",
    (_, cellIndices) => {
      const result = paintFleetPuzzleStroke(board, marks, cellIndices);

      expect(result).toBe(marks);
    },
  );
});

describe("fillFleetPuzzleLineWater", () => {
  const cases = [
    ["船の数が合っている行", { axis: "row", index: 1 }, [[7, "water"]]],
    [
      "数字が0の列",
      { axis: "column", index: 2 },
      [
        [2, "water"],
        [10, "water"],
        [14, "water"],
      ],
    ],
  ] as const;
  const marks = initialMarks.with(5, "ship").with(6, "water");

  test.each(cases)("%s の空白だけを海にすること", (_, line, expected) => {
    const result = fillFleetPuzzleLineWater(board, marks, line);

    expect(listChanges(marks, result)).toEqual(expected);
  });

  const unchangedCases = [
    ["足りない行", marks, { axis: "row", index: 0 }],
    [
      "多すぎる列",
      marks.with(3, "ship").with(7, "ship"),
      { axis: "column", index: 3 },
    ],
  ] as const;

  test.each(unchangedCases)(
    "船の数が%sを変えないこと",
    (_, unmatchedMarks, line) => {
      const result = fillFleetPuzzleLineWater(board, unmatchedMarks, line);

      expect(result).toBe(unmatchedMarks);
    },
  );
});
