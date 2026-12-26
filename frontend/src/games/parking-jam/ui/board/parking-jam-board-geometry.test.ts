import type { ParkingJamBoard } from "@/games/parking-jam/puzzle/board";

import {
  PARKING_JAM_CELL,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";

const opening = { side: "up", startOffset: 1, length: 2 } as const;

const board: ParkingJamBoard = {
  width: 5,
  height: 4,
  vehicles: [],
  fixedAreas: [],
  roadOpenings: [opening, { side: "right", startOffset: 1, length: 1 }],
};

describe("getBoundaryCurbs", () => {
  test("道路開口を除いた区間だけに、駐車場の外側へ縁石を配置すること", () => {
    const curbs = parkingJamBoardGeometry.getBoundaryCurbs(board, "play");
    const upperCurbs = curbs.filter(({ y, height }) => y + height === 0);

    expect(upperCurbs).toHaveLength(2);
    expect(upperCurbs[0]?.x).toBeLessThan(0);
    expect((upperCurbs[0]?.x ?? 0) + (upperCurbs[0]?.width ?? 0)).toBe(100);
    expect(upperCurbs[1]?.x).toBe(300);
  });
});

describe("getOpeningCurbs", () => {
  const [boundaryCurb] = parkingJamBoardGeometry.getBoundaryCurbs(
    board,
    "play",
  );

  test("道路開口の両端から、駐車場の縁石より外へ延ばすこと", () => {
    const curbs = parkingJamBoardGeometry.getOpeningCurbs(
      opening,
      board,
      "play",
    );

    expect(curbs.map(({ x, width }) => [x, x + width])).toEqual([
      [100 - (boundaryCurb?.height ?? 0), 100],
      [300, 300 + (boundaryCurb?.height ?? 0)],
    ]);
    for (const curb of curbs) {
      expect(curb.y).toBeLessThan(boundaryCurb?.y ?? 0);
      expect(curb.y + curb.height).toBe(0);
    }
  });
});

describe("findBlockingCurb", () => {
  const vehicle = {
    id: "blocked-car",
    row: 0,
    column: 1,
    orientation: "horizontal",
    length: 2,
  } as const;

  describe("車線の先に縁石がある場合", () => {
    test("車の進む車線をふさぐ縁石を返すこと", () => {
      const curb = parkingJamBoardGeometry.findBlockingCurb(
        board,
        "play",
        vehicle,
        "right",
      );

      expect(curb?.x).toBe(500);
      expect((curb?.y ?? 0) + (curb?.height ?? 0)).toBe(100);
    });
  });

  describe("車線の先が道路開口の場合", () => {
    const vehicleFacingOpening = { ...vehicle, row: 1 };

    test("縁石を返さないこと", () => {
      const curb = parkingJamBoardGeometry.findBlockingCurb(
        board,
        "play",
        vehicleFacingOpening,
        "right",
      );

      expect(curb).toBeNull();
    });
  });
});

describe("getExitPath", () => {
  const [, rightOpening] = board.roadOpenings;
  const [openingCurb] = parkingJamBoardGeometry.getOpeningCurbs(
    opening,
    board,
    "play",
  );

  test.each([
    ["上の出口", opening, { x: 100, width: 200 }],
    ["右の出口", rightOpening!, { y: 100, height: 100 }],
  ])("%sと同じ幅で、駐車場の縁から外の範囲を返すこと", (_, side, span) => {
    const path = parkingJamBoardGeometry.getExitPath(side, board, "play");

    expect(path).toMatchObject(span);
  });

  test("出口の両端の縁石より先まで延ばすこと", () => {
    const path = parkingJamBoardGeometry.getExitPath(opening, board, "play");

    expect(path.y).toBeLessThan(openingCurb?.y ?? 0);
  });
});

describe("getLaneCurb", () => {
  test("車の進む先をふさぐ縁石のうち、車の幅の分だけを返すこと", () => {
    const curb = parkingJamBoardGeometry.getLaneCurb(
      board,
      "play",
      {
        id: "lane-car",
        row: 2,
        column: 0,
        orientation: "horizontal",
        length: 2,
      },
      "left",
    );

    expect(curb).toMatchObject({ y: 200, height: 100 });
    expect(curb.x + curb.width).toBeCloseTo(0);
  });
});

describe("getViewBox", () => {
  const rightRoadOnly: ParkingJamBoard = {
    width: 3,
    height: 2,
    vehicles: [],
    fixedAreas: [],
    roadOpenings: [{ side: "right", startOffset: 0, length: 1 }],
  };

  describe("プレイ画面の盤面の場合", () => {
    test("どの辺にも同じ余白を取ること", () => {
      const viewBox = parkingJamBoardGeometry.getViewBox(rightRoadOnly, "play");

      expect(viewBox.x).toBeLessThan(0);
      expect(viewBox.y).toBe(viewBox.x);
      expect(viewBox.width).toBeCloseTo(300 - viewBox.x * 2);
      expect(viewBox.height).toBeCloseTo(200 - viewBox.y * 2);
    });
  });

  describe("遊び方の図で、向かい合う辺の片側にだけ道路開口がある場合", () => {
    test("その向かい合う辺の両方に、道路開口の無い辺の組より広い同じ余白を取ること", () => {
      const viewBox = parkingJamBoardGeometry.getViewBox(
        rightRoadOnly,
        "figure",
      );

      expect(viewBox).toEqual({ x: -50, y: -20, width: 400, height: 240 });
    });
  });
});

describe("getVehicleExitTranslation", () => {
  const vehicle = {
    id: "exit-car",
    row: 2,
    column: 1,
    orientation: "horizontal",
    length: 2,
  } as const;

  test("今の位置から盤外へ抜ける距離を返すこと", () => {
    const translation = parkingJamBoardGeometry.getVehicleExitTranslation(
      board,
      vehicle,
      "left",
      1,
    );

    expect(translation.x).toBeLessThan(-(vehicle.column * PARKING_JAM_CELL));
    expect(translation.y).toBe(0);
  });
});

describe("getLotMarksPath", () => {
  test("駐車場の内側の、マスの角ごとに十字を置くこと", () => {
    const path = parkingJamBoardGeometry.getLotMarksPath(board, "play");

    expect(path.match(/h/g)).toHaveLength(
      (board.width - 1) * (board.height - 1),
    );
  });
});

describe("listPillarRects", () => {
  test("車の入れないマスごとに、マスより小さい柱を1つずつ立てること", () => {
    const pillars = parkingJamBoardGeometry.listPillarRects({
      row: 1,
      column: 2,
      width: 2,
      height: 1,
    });

    expect(pillars.map(({ x }) => Math.floor(x / 100))).toEqual([2, 3]);
    for (const { width, height } of pillars) {
      expect(width).toBeLessThan(PARKING_JAM_CELL);
      expect(height).toBeLessThan(PARKING_JAM_CELL);
    }
  });
});
