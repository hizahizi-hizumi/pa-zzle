import type { BoardArea } from "@/components/play-board-area";
import {
  createInitialTangramState,
  getTangramPieceShape,
} from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  tangramPieces,
  turnTangramOrientation,
} from "@/games/tangram/puzzle/pieces";
import {
  type BoardLayout,
  type BoardPoint,
  type BoardRect,
  createBoardLayout,
  FULL_LIFT_REACH_PX,
  findPieceAt,
  getCarriedCenter,
  getPieceBounds,
  getPieceCenter,
  getPieceCorners,
  measureBoardSize,
  toBoardPoint,
  toSilhouettePoint,
} from "@/games/tangram/ui/board/board-geometry";

const { board, solution } = solvedBoards.square;
const initial = createInitialTangramState(board);
const phone = { width: 343, height: 528 };
const layout = createBoardLayout(board.outline, phone);
const largestSilhouette = solvedBoards.bat.board.outline;

const pieceIndexes = [...tangramPieces.keys()];
const [largeIndex, mediumIndex, smallIndex] = [0, 2, 6] as const;

function listRects({ silhouette, traySlots }: BoardLayout): BoardRect[] {
  return [
    silhouette,
    ...Object.values(traySlots).map((slot) => ({
      x: slot!.x,
      y: slot!.y,
      width: slot!.size,
      height: slot!.size,
    })),
  ];
}

function areApart(first: BoardRect, second: BoardRect): boolean {
  return (
    first.x + first.width <= second.x + 1e-6 ||
    second.x + second.width <= first.x + 1e-6 ||
    first.y + first.height <= second.y + 1e-6 ||
    second.y + second.height <= first.y + 1e-6
  );
}

describe("createBoardLayout", () => {
  const areas: readonly [string, BoardArea][] = [
    ["縦に長い場所", phone],
    ["横に長い場所", { width: 1_200, height: 640 }],
  ];

  test.each(areas)(
    "%sで、影と手元の四角を、重ねずに場所の中へ収めること",
    (_, area) => {
      const rects = listRects(createBoardLayout(largestSilhouette, area));

      expect(
        rects.every(
          ({ x, y, width, height }) =>
            x >= -1e-6 &&
            y >= -1e-6 &&
            x + width <= area.width + 1e-6 &&
            y + height <= area.height + 1e-6,
        ),
      ).toBe(true);
      expect(
        rects.every((first, index) =>
          rects.slice(index + 1).every((second) => areApart(first, second)),
        ),
      ).toBe(true);
    },
  );

  test("手元に出すピースを選ぶと、そのピースの四角だけを作ること", () => {
    const { traySlots, flipButton } = createBoardLayout(board.outline, phone, [
      mediumIndex,
    ]);

    expect(Object.keys(traySlots)).toEqual([String(mediumIndex)]);
    expect(flipButton).toBeNull();
  });
});

describe("measureBoardSize", () => {
  test("返した大きさの場所に、その縮尺で影と手元が収まること", () => {
    const leg = 40;
    const { widths, height } = measureBoardSize(board.outline, pieceIndexes);
    const { unitPx } = createBoardLayout(board.outline, {
      width: Math.max(
        ...widths.map(({ legs, fixedPx }) => legs * leg + fixedPx),
      ),
      height: height.legs * leg + height.fixedPx,
    });

    expect(unitPx * Math.SQRT2).toBeGreaterThan(leg * 0.98);
  });
});

describe("toSilhouettePoint", () => {
  test("盤面の点に直した影の座標を、元に戻すこと", () => {
    const point = { x: 1.5, y: 2.25 };
    const restored = toSilhouettePoint(layout, toBoardPoint(layout, point));

    expect(restored.x).toBeCloseTo(point.x, 6);
    expect(restored.y).toBeCloseTo(point.y, 6);
  });
});

describe("getPieceCenter", () => {
  test.each(pieceIndexes)(
    "手元のピース %i を、どの向きでも四角の中に収めること",
    (pieceIndex) => {
      const slot = layout.traySlots[pieceIndex]!;
      let state = initial;
      const overflows: number[] = [];
      for (let count = 0; count < 8; count += 1) {
        const { x, y, width, height } = getPieceBounds(
          layout,
          getTangramPieceShape(state, pieceIndex),
          getPieceCenter(layout, state, pieceIndex)!,
        );
        overflows.push(
          Math.max(
            slot.x - x,
            slot.y - y,
            x + width - slot.x - slot.size,
            y + height - slot.y - slot.size,
          ),
        );
        state = state.with(pieceIndex, {
          ...turnTangramOrientation(
            tangramPieces[pieceIndex]!,
            state[pieceIndex]!,
          ),
          position: null,
        });
      }

      expect(Math.max(...overflows)).toBeLessThanOrEqual(0);
    },
  );
});

/** いちばん長い辺の真ん中から、ピースの外へ `distancePx` だけ離れた点。 */
function getPointOutsideEdge(
  center: BoardPoint,
  corners: readonly BoardPoint[],
  distancePx: number,
): BoardPoint {
  const edges = corners.map((start, index) => {
    const end = corners[(index + 1) % corners.length]!;
    return { start, x: end.x - start.x, y: end.y - start.y };
  });
  const { start, x, y } = edges.toSorted(
    (first, second) =>
      Math.hypot(second.x, second.y) - Math.hypot(first.x, first.y),
  )[0]!;
  const length = Math.hypot(x, y);
  return {
    x: center.x + start.x + x / 2 + (y / length) * distancePx,
    y: center.y + start.y + y / 2 - (x / length) * distancePx,
  };
}

describe("findPieceAt", () => {
  // 答えでは、小さい三角形 (4,2)(4,4)(3,3) の左下の辺の隣に、大きい三角形 (4,4)(0,4)(2,2) がある。
  const edge = toBoardPoint(layout, { x: 3.5, y: 3.5 });
  const nearSmall = { x: edge.x - 2, y: edge.y + 2 };
  const insideLarge = { x: edge.x - 8, y: edge.y + 8 };

  const largeCenter = getPieceCenter(layout, initial, largeIndex)!;
  const largeCorners = getPieceCorners(
    layout,
    getTangramPieceShape(initial, largeIndex),
  );

  const handCases = [
    ["縁から少し外", 9, largeIndex],
    ["縁から離れた、四角の空いた所", 14, null],
  ] as const;

  test.each(handCases)(
    "手元では、ピースの%sで受けるピースを返すこと",
    (_, distancePx, expected) => {
      const found = findPieceAt(
        layout,
        initial,
        getPointOutsideEdge(largeCenter, largeCorners, distancePx),
      );

      expect(found).toBe(expected);
    },
  );

  const placedCases = [
    ["小さいピースの縁のすぐ外", nearSmall, smallIndex],
    ["小さいピースから離れた、大きいピースの中", insideLarge, largeIndex],
    ["どのピースからも離れた所", { x: 1, y: 1 }, null],
  ] as const;

  test.each(placedCases)(
    "影の上では、%sで受けるピースを返すこと",
    (_, point, expected) => {
      const found = findPieceAt(layout, solution, point);

      expect(found).toBe(expected);
    },
  );
});

describe("getCarriedCenter", () => {
  const shape = getTangramPieceShape(initial, largeIndex);
  const pointer = { x: 200, y: 300 };
  const grip = { x: 5, y: -7 };

  test("つかんだ所から離れないうちは、つかんだ所をポインターの下に保つこと", () => {
    const center = getCarriedCenter(layout, shape, grip, pointer, 0);

    expect(center).toEqual({ x: 195, y: 307 });
  });

  test("指がつかんだ所から離れるほど、少しずつ持ち上げること", () => {
    const heights = [0, 40, 80, 120].map(
      (reachPx) => getCarriedCenter(layout, shape, grip, pointer, reachPx).y,
    );
    const steps = heights.slice(1).map((y, index) => heights[index]! - y);

    expect(steps.every((step) => step > 0)).toBe(true);
    expect(Math.max(...steps) - Math.min(...steps)).toBeCloseTo(0, 6);
  });

  test("持ち上げきると、ピースの全体を指の上へ出し、それ以上は上げないこと", () => {
    const center = getCarriedCenter(
      layout,
      shape,
      grip,
      pointer,
      FULL_LIFT_REACH_PX * 2,
    );
    const { y, height } = getPieceBounds(layout, shape, center);

    expect(y + height).toBeCloseTo(pointer.y - 30, 6);
  });
});
