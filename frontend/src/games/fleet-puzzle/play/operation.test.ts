import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeOperation,
} from "@/games/fleet-puzzle/play/operation";
import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";

const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
const marks = createInitialFleetPuzzleMarks(board);

describe("createFleetPuzzleStrokeOperation", () => {
  const cases = [
    ["船を置いた", null, "ship", "ship-placed"],
    ["海を付けた", "ship", "water", "water-placed"],
    ["空白にした", "water", null, "emptied"],
  ] as const;

  test.each(cases)("%s ことと、そのマスを返すこと", (_, from, to, type) => {
    const start = marks.with(4, from);
    const after = marks.with(4, to);

    const operation = createFleetPuzzleStrokeOperation(3, {
      start,
      before: start,
      after,
    });

    expect(operation).toEqual({ id: 3, type, cellIndices: [4] });
  });

  test("なぞりを縮めて元へ戻ったマスは、知らせないこと", () => {
    const operation = createFleetPuzzleStrokeOperation(3, {
      start: marks,
      before: marks.with(4, "ship").with(5, "ship"),
      after: marks.with(4, "ship"),
    });

    expect(operation).toBeNull();
  });
});

describe("createFleetPuzzleLineOperation", () => {
  test("数字が合っている行の空白を海にしたことと、そのマスを返すこと", () => {
    const line = { axis: "row", index: 1 } as const;
    const after = marks.with(3, "water").with(4, "water").with(5, "water");

    const operation = createFleetPuzzleLineOperation(3, board, {
      line,
      before: marks,
      after,
    });

    expect(operation).toEqual({
      id: 3,
      type: "line-filled",
      line,
      cellIndices: [3, 4, 5],
    });
  });

  test("数字が合っていない行は、断ったことを返すこと", () => {
    const line = { axis: "row", index: 0 } as const;

    const operation = createFleetPuzzleLineOperation(3, board, {
      line,
      before: marks,
      after: marks,
    });

    expect(operation).toEqual({ id: 3, type: "line-rejected", line });
  });

  test("数字が合っていて空白が残っていない行は、知らせないこと", () => {
    const filled = marks.with(3, "water").with(4, "water").with(5, "water");

    const operation = createFleetPuzzleLineOperation(3, board, {
      line: { axis: "row", index: 1 },
      before: filled,
      after: filled,
    });

    expect(operation).toBeNull();
  });
});
