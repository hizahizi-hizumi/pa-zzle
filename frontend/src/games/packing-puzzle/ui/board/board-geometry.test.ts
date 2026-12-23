import { difficultyLevels } from "@/games/difficulty";
import {
  createPackingPuzzleProblem,
  PACKING_PUZZLE_GENERATOR_VERSION,
} from "@/games/packing-puzzle/problem/problem";
import {
  listPackingPuzzlePoolEntries,
  toPackingPuzzlePooledProblem,
} from "@/games/packing-puzzle/problem/problem-pool";
import {
  createPackingPuzzleShape,
  getPackingPuzzleShapeLength,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  createBoardLayout,
  createShapeOutlinePath,
  FRAME_RIM_CELLS,
  getDraggedPiecePoint,
  getNearestCell,
  getPieceGrip,
  getPiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";

const board = createPackingPuzzleProblem({
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 2, 1, 0] },
});
const area = { width: 360, height: 540 };
const layout = createBoardLayout(board, area, true);

type Box = { left: number; top: number; right: number; bottom: number };

function listBoxes(
  { frame, traySlots }: BoardLayout,
  { rowCount, columnCount }: { rowCount: number; columnCount: number },
): Box[] {
  const rim = FRAME_RIM_CELLS * frame.cellPx;
  return [
    {
      left: frame.x - rim,
      top: frame.y - rim,
      right: frame.x + columnCount * frame.cellPx + rim,
      bottom: frame.y + rowCount * frame.cellPx + rim,
    },
    ...traySlots.map(({ x, y, size }) => ({
      left: x,
      top: y,
      right: x + size,
      bottom: y + size,
    })),
  ];
}

function overlaps(first: Box, second: Box): boolean {
  const allowancePx = 0.001;
  return (
    first.left < second.right - allowancePx &&
    second.left < first.right - allowancePx &&
    first.top < second.bottom - allowancePx &&
    second.top < first.bottom - allowancePx
  );
}

describe("createBoardLayout", () => {
  const phoneAreas = [
    ["iPhone 16 相当", { width: 361, height: 547 }],
    ["iPhone 6 相当", { width: 343, height: 555 }],
  ] as const;
  const problems = difficultyLevels.flatMap(({ id }) =>
    listPackingPuzzlePoolEntries(id).map(
      (entry) => toPackingPuzzlePooledProblem(entry).problem,
    ),
  );

  test.each(phoneAreas)(
    "%s のプレイ画面で、全問の枠と手元の四角をはみ出しも重なりもなく置き、四角の一辺を44px以上にすること",
    (_, phoneArea) => {
      const broken = problems.filter((problem) => {
        const phoneLayout = createBoardLayout(problem, phoneArea, true);
        const boxes = listBoxes(phoneLayout, problem.frame);
        const outside = boxes.some(
          ({ left, top, right, bottom }) =>
            left < -0.001 ||
            top < -0.001 ||
            right > phoneArea.width + 0.001 ||
            bottom > phoneArea.height + 0.001,
        );
        const overlapping = boxes.some((box, index) =>
          boxes.slice(index + 1).some((other) => overlaps(box, other)),
        );
        return (
          outside ||
          overlapping ||
          phoneLayout.traySlots.length !== problem.pieces.length ||
          phoneLayout.traySlots.some(({ size }) => size < 44)
        );
      });

      expect(broken).toEqual([]);
    },
  );

  test("手元の四角を、どの向きのピースも入る大きさにすること", () => {
    const tooSmall = board.pieces.filter(
      (shape, pieceIndex) =>
        getPackingPuzzleShapeLength(shape) * layout.trayCellPx >
        layout.traySlots[pieceIndex]!.size,
    );

    expect(tooSmall).toEqual([]);
  });

  test("手元を見せないと、その分も枠に使うこと", () => {
    const shortArea = { width: 360, height: 240 };

    const withoutTray = createBoardLayout(board, shortArea, false);
    const withTray = createBoardLayout(board, shortArea, true);

    expect(withoutTray.traySlots).toEqual([]);
    expect(withoutTray.frame.cellPx).toBeGreaterThan(withTray.frame.cellPx);
  });
});

describe("getPiecePlacement", () => {
  const shape = board.pieces[0]!;

  test("枠に置いたピースの左上を、置いたマスの左上に重ねること", () => {
    const placement = getPiecePlacement(layout, shape, 0, {
      row: 1,
      column: 2,
    });

    expect(placement).toEqual({
      x: layout.frame.x + 2 * layout.frame.cellPx,
      y: layout.frame.y + layout.frame.cellPx,
      cellPx: layout.frame.cellPx,
    });
  });

  test("手元のピースの中心を、四角の中心に重ねること", () => {
    const placement = getPiecePlacement(layout, shape, 0, null)!;
    const slot = layout.traySlots[0]!;

    expect(
      placement.x + (shape.columnCount * placement.cellPx) / 2,
    ).toBeCloseTo(slot.x + slot.size / 2);
    expect(placement.y + (shape.rowCount * placement.cellPx) / 2).toBeCloseTo(
      slot.y + slot.size / 2,
    );
  });
});

describe("getDraggedPiecePoint", () => {
  const shape = board.pieces[0]!;
  const placement = getPiecePlacement(layout, shape, 0, null)!;
  const pressed = {
    x: placement.x + placement.cellPx * 0.5,
    y: placement.y + placement.cellPx * 1.5,
  };

  test("枠の大きさに広げても、手元でつかんだマスを指の下に保つこと", () => {
    const point = getDraggedPiecePoint(
      layout,
      getPieceGrip(placement, shape, pressed),
      { x: 200, y: 200 },
    );

    expect(point.x).toBeCloseTo(200 - layout.frame.cellPx * 0.5);
    expect(point.y).toBeCloseTo(200 - layout.frame.cellPx * 1.5);
  });

  test("四角の余白をつかんだら、ピースのいちばん近い縁をつかんだとみなすこと", () => {
    const grip = getPieceGrip(placement, shape, {
      x: placement.x - 10,
      y: placement.y + 1_000,
    });

    expect(grip).toEqual({ x: 0, y: shape.rowCount });
  });
});

describe("getNearestCell", () => {
  const { x, y, cellPx } = layout.frame;
  const cases = [
    ["マスの角", 0, { row: 1, column: 2 }],
    ["半マスに届かないずれ", 0.49, { row: 1, column: 2 }],
    ["半マスを超えるずれ", 0.51, { row: 2, column: 3 }],
  ] as const;

  test.each(cases)("%sで、いちばん近いマスを返すこと", (_, shift, expected) => {
    const cell = getNearestCell(layout, {
      x: x + (2 + shift) * cellPx,
      y: y + (1 + shift) * cellPx,
    });

    expect(cell).toEqual(expected);
  });
});

describe("createShapeOutlinePath", () => {
  test("外周の曲がり角だけを、内側へずらした点でつなぐこと", () => {
    const path = createShapeOutlinePath(
      createPackingPuzzleShape([
        { row: 0, column: 0 },
        { row: 1, column: 0 },
        { row: 1, column: 1 },
      ]),
      0.25,
    );

    expect(path).toBe(
      "M0.25 0.25L0.75 0.25L0.75 1.25L1.75 1.25L1.75 1.75L0.25 1.75Z",
    );
  });
});
