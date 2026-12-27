import {
  _private,
  DIRECTION_COUNT,
  fromGenerationBoard,
} from "@/games/ice-floor-maze/problem/generation/state-space";
import {
  createStaticBoardGraph,
  createStaticFloor,
  createStaticStopper,
  measureStaticFloors,
} from "@/games/ice-floor-maze/problem/generation/static-tactics";
import {
  iceFloorMazeDirections,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import { createIceFloorMazeInitialState } from "@/games/ice-floor-maze/puzzle/state";
import { createProblemSeededRandom } from "@/games/problem-seed";

const { parseGenerationBoardRows } = _private;

function createGraph(rows: readonly string[], start: number) {
  const board = parseGenerationBoardRows(rows);
  return createStaticBoardGraph(
    board.width,
    board.height,
    createStaticStopper(board),
    start,
    null,
    createStaticFloor(board),
  );
}

describe("createStaticBoardGraph", () => {
  const random = createProblemSeededRandom("ice-floor-maze:static-floor");
  const rows = Array.from({ length: 7 }, () =>
    Array.from({ length: 6 }, () => {
      const roll = random();
      return roll < 0.2 ? "#" : roll < 0.32 ? "o" : ".";
    }).join(""),
  );
  const board = parseGenerationBoardRows(rows);
  const playable = fromGenerationBoard(board);
  const start = board.cells.indexOf(0);

  test("床のある盤面で、停止点からの滑りが遊ぶときの規則と一致すること", () => {
    const graph = createGraph(rows, start);

    const mismatches = Array.from(graph.order).flatMap((stop) =>
      iceFloorMazeDirections.flatMap((direction, directionIndex) => {
        const slide = slideIceFloorMazePiece(
          playable,
          createIceFloorMazeInitialState(playable, stop),
          direction,
        );
        const expected = slide.status === "slid" ? slide.to : -1;
        return graph.ends[stop * DIRECTION_COUNT + directionIndex] === expected
          ? []
          : [{ stop, direction }];
      }),
    );

    expect(mismatches).toEqual([]);
  });
});

describe("measureStaticFloors", () => {
  describe("止まる床・おとりの床・効かない床が1つずつある場合", () => {
    // 床19は最短経路で使う床。
    // 床12はおとり、床4は外壁の手前なので氷でも止まり方が変わらない。
    const rows = ["..#.o#", "..#...", "o..##.", ".o#.#.", "......", "..#.##"];
    const graph = createGraph(rows, 11);

    test("床の役割を数えること", () => {
      const floors = measureStaticFloors(graph, 11, 18, 3);

      expect(floors).toMatchObject({
        floorCount: 3,
        usedFloorCount: 1,
        floorStopCount: 1,
        decoyFloorCount: 1,
        irrelevantFloorCount: 1,
        repeatCount: 0,
        tapCount: 0,
      });
    });
  });

  describe("床が滑る向きに隣り合う場合", () => {
    const graph = createGraph(["..oo.#"], 0);

    test("同じ向きが続く最短解と、1マスだけ進む同じ向きの手（連打）を数えること", () => {
      const floors = measureStaticFloors(graph, 0, 4, 3);

      expect(floors).toMatchObject({ repeatCount: 2, tapCount: 2 });
    });
  });

  describe("床の無い盤面の場合", () => {
    const graph = createGraph(["....#", ".#...", "....."], 0);

    test("床の働きを0とすること", () => {
      const floors = measureStaticFloors(graph, 0, 3, 3);

      expect(floors).toEqual({
        floorCount: 0,
        usedFloorCount: 0,
        floorStopCount: 0,
        decoyFloorCount: 0,
        irrelevantFloorCount: 0,
        repeatCount: 0,
        nearRepeatCount: 0,
        tapCount: 0,
        splitReadingDepth: 0,
      });
    });
  });
});
