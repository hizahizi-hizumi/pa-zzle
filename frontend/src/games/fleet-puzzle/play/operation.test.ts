import {
  createFleetPuzzleLineOperation,
  createFleetPuzzleStrokeEndOperation,
  createFleetPuzzleStrokeOperation,
} from "@/games/fleet-puzzle/play/operation";
import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";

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

describe("createFleetPuzzleStrokeEndOperation", () => {
  const strokeMarks = { start: marks, before: marks, after: marks };
  const shipMarks = marks.with(4, "ship");

  test("見えているマスを押したなら、動かせないマスを押したことを返すこと", () => {
    const operation = createFleetPuzzleStrokeEndOperation(
      3,
      board,
      createFleetPuzzlePress(0, "ship"),
      strokeMarks,
    );

    expect(operation).toEqual({ id: 3, type: "given-pressed", cellIndex: 0 });
  });

  test("見えているマスから隣へなぞったなら、押したことにしないこと", () => {
    const operation = createFleetPuzzleStrokeEndOperation(
      3,
      board,
      { mark: "ship", cellIndices: [0], firstNeighborIndex: 1 },
      strokeMarks,
    );

    expect(operation).toBeNull();
  });

  test("離したときに変わったマスを知らせること", () => {
    const operation = createFleetPuzzleStrokeEndOperation(
      3,
      board,
      createFleetPuzzlePress(4, "water"),
      {
        start: shipMarks,
        before: shipMarks,
        after: marks.with(4, "water"),
      },
    );

    expect(operation).toEqual({
      id: 3,
      type: "water-placed",
      cellIndices: [4],
    });
  });
});

describe("createFleetPuzzleLineOperation", () => {
  const matchedRow = { axis: "row", index: 1 } as const;
  const shortRow = { axis: "row", index: 0 } as const;
  const filledMarks = marks.with(3, "water").with(4, "water").with(5, "water");

  test("数字が合っている行の空白を海にしたことと、そのマスを返すこと", () => {
    const operation = createFleetPuzzleLineOperation(3, board, {
      line: matchedRow,
      before: marks,
      after: filledMarks,
    });

    expect(operation).toEqual({
      id: 3,
      type: "line-filled",
      line: matchedRow,
      cellIndices: [3, 4, 5],
    });
  });

  test("数字が合っていない行は、断ったことを返すこと", () => {
    const operation = createFleetPuzzleLineOperation(3, board, {
      line: shortRow,
      before: marks,
      after: marks,
    });

    expect(operation).toEqual({ id: 3, type: "line-rejected", line: shortRow });
  });

  test("数字が合っていて空白が残っていない行は、知らせないこと", () => {
    const operation = createFleetPuzzleLineOperation(3, board, {
      line: matchedRow,
      before: filledMarks,
      after: filledMarks,
    });

    expect(operation).toBeNull();
  });
});
