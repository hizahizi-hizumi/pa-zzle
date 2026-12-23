import { difficultyLevels } from "@/games/difficulty";
import {
  createPackingPuzzleProblem,
  PACKING_PUZZLE_GENERATOR_VERSION,
} from "@/games/packing-puzzle/problem/problem";
import {
  listPackingPuzzlePoolEntries,
  toPackingPuzzlePooledProblem,
} from "@/games/packing-puzzle/problem/problem-pool";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";
import { getPackingPuzzleShapeLength } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  createBoardLayout,
  FRAME_RIM_CELLS,
  findLandingCell,
  getCarriedPiecePoint,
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
    ["iPhone 16 相当", { width: 361, height: 535 }],
    ["iPhone 6 相当", { width: 343, height: 543 }],
  ] as const;
  const crowded = parseFilledBoard([
    "AAAAAAIJ",
    "BBBBBBIJ",
    "CCDDEEIJ",
    "CCDDEEIJ",
    "FFGGKKLL",
    "FFGGKKLL",
    "HHMMNNOO",
    "HHMMNNOO",
  ]).board;
  const problems = [
    crowded,
    ...difficultyLevels.flatMap(({ id }) =>
      listPackingPuzzlePoolEntries(id).map(
        (entry) => toPackingPuzzlePooledProblem(entry).problem,
      ),
    ),
  ];

  test.each(phoneAreas)(
    "%s のプレイ画面で、全問と、6マスの棒を含む15個の盤面の枠と手元の四角をはみ出しも重なりもなく置き、四角の一辺を44px以上にすること",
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

  test("横長の場所では、手元を枠の右に置くこと", () => {
    const { frame, traySlots } = createBoardLayout(
      board,
      { width: 1_248, height: 676 },
      true,
    );
    const frameRight = frame.x + board.frame.columnCount * frame.cellPx;

    expect(traySlots.every(({ x }) => x > frameRight)).toBe(true);
  });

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

describe("getCarriedPiecePoint", () => {
  const shape = board.pieces[0]!;
  const grip = { x: 0.5, y: 1.5 };
  const pointer = { x: 200, y: 200 };

  test("浮かせないピースは、つかんだ所をポインターの下に保つこと", () => {
    const point = getCarriedPiecePoint(layout, shape, grip, pointer, false);

    expect(point.x).toBeCloseTo(200 - layout.frame.cellPx * 0.5);
    expect(point.y).toBeCloseTo(200 - layout.frame.cellPx * 1.5);
  });

  test("浮かせるピースは、下端が指より上に出ること", () => {
    const point = getCarriedPiecePoint(layout, shape, grip, pointer, true);

    expect(point.x).toBeCloseTo(200 - layout.frame.cellPx * 0.5);
    expect(point.y + shape.rowCount * layout.frame.cellPx).toBeLessThan(200);
  });
});

describe("getPieceGrip", () => {
  const shape = board.pieces[0]!;
  const placement = getPiecePlacement(layout, shape, 0, null)!;

  test("つかんだ所を、ピースの左上からのマスの数で返すこと", () => {
    const grip = getPieceGrip(placement, shape, {
      x: placement.x + placement.cellPx * 0.5,
      y: placement.y + placement.cellPx * 1.5,
    });

    expect(grip.x).toBeCloseTo(0.5);
    expect(grip.y).toBeCloseTo(1.5);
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

describe("findLandingCell", () => {
  const { x, y, cellPx } = layout.frame;
  const point = { x: x + 2.4 * cellPx, y: y + 1.1 * cellPx };
  const cases = [
    ["いちばん近いマスに置ければ、そのマス", ["1,2", "1,3"], "1,2"],
    ["いちばん近いマスに置けなければ、届く範囲で次に近いマス", ["1,3"], "1,3"],
    ["置ける所が届く範囲に無ければ null", ["0,2", "1,1"], null],
  ] as const;

  test.each(cases)("%s を返すこと", (_, placeable, expected) => {
    const landing = findLandingCell(layout, point, ({ row, column }) =>
      (placeable as readonly string[]).includes(`${row},${column}`),
    );

    expect(landing === null ? null : `${landing.row},${landing.column}`).toBe(
      expected,
    );
  });
});
