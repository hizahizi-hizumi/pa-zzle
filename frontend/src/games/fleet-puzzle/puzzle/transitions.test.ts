import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  type FleetPuzzleStroke,
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
  previewFleetPuzzleStroke,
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
const emptyBoard = parseFleetPuzzleBoard("4x4|211|1201|2101|................");

/** `#` は船、`~` は海。 */
function parseMarks(text: string): FleetPuzzleMarks {
  return Array.from(text, (character) => {
    if (character === "#") {
      return "ship";
    }
    return character === "~" ? "water" : null;
  });
}

function drag(cellIndices: readonly number[]): FleetPuzzleStroke {
  return { cellIndices, firstNeighborIndex: cellIndices[1] ?? null };
}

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
      const result = paintFleetPuzzleStroke(
        board,
        marks,
        createFleetPuzzlePress(cellIndex),
      );

      expect(listChanges(marks, result)).toEqual([[cellIndex, expected]]);
    },
  );

  /** 空白・置いた船・置いた海と、見えている船・見えている海を、始めのマスと隣のマスの組にした1行の盤面。 */
  const neighborCases = [
    ["空白", "空白", "..", "..", "##"],
    ["空白", "置いた船", "..", ".#", "##"],
    ["空白", "置いた海", "..", ".~", "#~"],
    ["空白", "見えている船", ".M", ".#", "##"],
    ["空白", "見えている海", ".~", ".~", "#~"],
    ["置いた船", "空白", "..", "#.", "##"],
    ["置いた船", "置いた船", "..", "##", ".."],
    ["置いた船", "置いた海", "..", "#~", "#~"],
    ["置いた船", "見えている船", ".M", "##", "##"],
    ["置いた船", "見えている海", ".~", "#~", "#~"],
    ["置いた海", "空白", "..", "~.", "~~"],
    ["置いた海", "置いた船", "..", "~#", "~#"],
    ["置いた海", "置いた海", "..", "~~", ".."],
    ["置いた海", "見えている船", ".M", "~#", "~#"],
    ["置いた海", "見えている海", ".~", "~~", "~~"],
    ["見えている船", "空白", "M.", "#.", "##"],
    ["見えている船", "置いた船", "M.", "##", "#."],
    ["見えている船", "置いた海", "M.", "#~", "#~"],
    ["見えている船", "見えている船", "MM", "##", "##"],
    ["見えている船", "見えている海", "M~", "#~", "#~"],
    ["見えている海", "空白", "~.", "~.", "~~"],
    ["見えている海", "置いた船", "~.", "~#", "~#"],
    ["見えている海", "置いた海", "~.", "~~", "~."],
    ["見えている海", "見えている船", "~M", "~#", "~#"],
    ["見えている海", "見えている海", "~~", "~~", "~~"],
  ] as const;

  test.each(neighborCases)(
    "%s から隣の%sへなぞると、始めと同じものを伸ばすか、続く分を消すこと",
    (_from, _to, givens, before, expected) => {
      const pairBoard = parseFleetPuzzleBoard(`2x2|2|20|11|${givens}..`);

      const result = paintFleetPuzzleStroke(
        pairBoard,
        parseMarks(`${before}..`),
        drag([0, 1]),
      );

      expect(result).toEqual(parseMarks(`${expected}..`));
    },
  );

  const strokeCases = [
    ["空白から始めると、途中の船と海を残して空白を船にする", ".#~.", "##~#"],
    [
      "船から空白へ出ると、先にある船と海を残して空白を船にする",
      "#.#~",
      "###~",
    ],
    [
      "海から空白へ出ると、先にある船と海を残して空白を海にする",
      "~.~#",
      "~~~#",
    ],
    ["船から船へ出ると、途切れず続く船だけを消す", "##.#", "...#"],
    ["海から海へ出ると、途切れず続く海だけを消す", "~~~#", "...#"],
  ] as const;

  test.each(strokeCases)("%s こと", (_, before, expected) => {
    const result = paintFleetPuzzleStroke(
      emptyBoard,
      parseMarks(`${before}............`),
      drag([0, 1, 2, 3]),
    );

    expect(result).toEqual(parseMarks(`${expected}............`));
  });

  describe("見えている船を挟んで、置いた船が続いている場合", () => {
    const connectedMarks = initialMarks.with(0, "ship").with(8, "ship");

    test("端の船から見えている船へなぞると、何も消さずに先の空白を船にすること", () => {
      const result = paintFleetPuzzleStroke(
        board,
        connectedMarks,
        drag([0, 4, 8, 12]),
      );

      expect(listChanges(connectedMarks, result)).toEqual([[12, "ship"]]);
    });
  });

  describe("隣へ出てから指を戻した場合", () => {
    const placedMarks = parseMarks("##.#............");

    test("伸ばしていたなら、始めのマスを変えないこと", () => {
      const result = paintFleetPuzzleStroke(emptyBoard, placedMarks, {
        cellIndices: [3],
        firstNeighborIndex: 2,
      });

      expect(result).toBe(placedMarks);
    });

    test("消していたなら、始めのマスだけを消すこと", () => {
      const result = paintFleetPuzzleStroke(emptyBoard, placedMarks, {
        cellIndices: [0],
        firstNeighborIndex: 1,
      });

      expect(listChanges(placedMarks, result)).toEqual([[0, null]]);
    });

    test("反対の側へ折り返しても、最初に入った隣のマスで決めたほうを続けること", () => {
      const result = paintFleetPuzzleStroke(emptyBoard, placedMarks, {
        cellIndices: [1, 2, 3],
        firstNeighborIndex: 0,
      });

      expect(listChanges(placedMarks, result)).toEqual([[1, null]]);
    });
  });

  test.each([
    ["船", 4],
    ["海", 15],
  ])("見えている%sを押しても、同じ盤面をそのまま返すこと", (_, cellIndex) => {
    const result = paintFleetPuzzleStroke(
      board,
      marks,
      createFleetPuzzlePress(cellIndex),
    );

    expect(result).toBe(marks);
  });
});

describe("previewFleetPuzzleStroke", () => {
  const marks = initialMarks.with(1, "ship").with(2, "water");

  test("空白を押している間は、船にして見せること", () => {
    const result = previewFleetPuzzleStroke(
      board,
      marks,
      createFleetPuzzlePress(0),
    );

    expect(listChanges(marks, result)).toEqual([[0, "ship"]]);
  });

  test.each([
    ["船", 1],
    ["海", 2],
  ])("置いた%sを押している間は、まだ進めずに見せること", (_, cellIndex) => {
    const result = previewFleetPuzzleStroke(
      board,
      marks,
      createFleetPuzzlePress(cellIndex),
    );

    expect(result).toBe(marks);
  });

  test("置いた船から隣の空白へ出ると、伸ばした船を見せること", () => {
    const result = previewFleetPuzzleStroke(board, marks, drag([1, 5]));

    expect(listChanges(marks, result)).toEqual([[5, "ship"]]);
  });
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
