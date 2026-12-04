import { act, cleanup, renderHook } from "@testing-library/react";
import * as problemSeed from "@/games/problem-seed";
import { useShuttleParkingPlay } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingIdentifiedProblem } from "@/games/shuttle-parking/problem/problem";
import { createShuttleParkingProblemIdentity } from "@/games/shuttle-parking/problem/problem";
import type { ShuttleParkingPooledProblem } from "@/games/shuttle-parking/problem/problem-pool";
import { selectShuttleParkingProblemForDifficulty } from "@/games/shuttle-parking/problem-selection";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

type HookResult = ReturnType<typeof useShuttleParkingPlay>;

// 4×4・上だけが開いている。待機枠は2つ。車4・2・5・3・0・1の順に出すと全員を送り出せる。
// 先に車0を出すと罠に入り、続けて車4・2と出すと詰む。車4を待たせているときの車1は、最後の枠を乗れない車で埋めて
// すぐ詰むので出せない（session.test.ts と同じ問題）。
const problem = {
  lot: {
    size: 4,
    openSides: ["top"],
    cars: [
      { row: 0, column: 0, orientation: "vertical", capacity: 2, color: "c" },
      { row: 0, column: 1, orientation: "vertical", capacity: 2, color: "a" },
      { row: 0, column: 2, orientation: "vertical", capacity: 2, color: "c" },
      { row: 2, column: 2, orientation: "vertical", capacity: 2, color: "b" },
      { row: 0, column: 3, orientation: "vertical", capacity: 2, color: "a" },
      { row: 2, column: 3, orientation: "vertical", capacity: 2, color: "d" },
    ],
  },
  passengers: ["c", "c", "d", "d", "b", "b", "a", "a", "c", "c", "a", "a"],
  bayCount: 2,
} as const satisfies ShuttleParkingIdentifiedProblem["problem"];
const allCarIds = [0, 1, 2, 3, 4, 5];
const solution = [4, 2, 5, 3, 0, 1];
const given: ShuttleParkingPooledProblem = {
  problem,
  identity: createShuttleParkingProblemIdentity(problem),
  trapWeight: 2,
};

describe("useShuttleParkingPlay", () => {
  describe.each(["1", "5"] as const)("レベル %s の場合", (difficulty) => {
    let result: { current: HookResult };

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed").mockReturnValue("selection");
      ({ result } = renderHook(() => useShuttleParkingPlay(difficulty)));
    });

    test("そのレベルの問題集の問題でプレイを始めること", () => {
      const selected = selectShuttleParkingProblemForDifficulty(
        difficulty,
        "selection",
      );

      expect(result.current.problemIdentity).toEqual(selected.identity);
      expect(result.current.problem).toEqual(selected.problem);
    });
  });

  describe("開始時に問題を渡す場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() => useShuttleParkingPlay("2", given)));
    });

    test("進路を塞がれた車を押すと、盤面を変えずに出られなかったことを知らせること", () => {
      act(() => result.current.exitCar(3));

      expect(result.current.operation).toMatchObject({
        type: "blocked",
        carId: 3,
        reason: "path-blocked",
      });
      expect(result.current.state.parkedCarIds).toEqual(allCarIds);
    });

    test("車を出すと、乗車と出発を時刻順に並べた知らせを返すこと", () => {
      for (const carId of solution.slice(0, 4)) {
        act(() => result.current.exitCar(carId));
      }

      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "exited",
        carId: 3,
        side: "top",
      });
      expect(
        operation?.type === "exited" &&
          operation.timeline.frames.map(({ boardedCount, departingCarId }) => [
            boardedCount,
            departingCarId,
          ]),
      ).toEqual([
        [4, null],
        [4, null],
        [5, null],
        [6, null],
        [6, 3],
        [6, null],
        [7, null],
        [8, null],
        [8, 4],
        [8, null],
      ]);
      expect(result.current.canUndo).toBe(true);
    });

    test("出したらすぐ詰む車を押すと、盤面を変えずに知らせること", () => {
      act(() => result.current.exitCar(4));
      act(() => result.current.exitCar(1));

      expect(result.current.operation).toMatchObject({
        type: "blocked",
        carId: 1,
        reason: "dead-end",
      });
      expect(result.current.state.parkedCarIds).toEqual([0, 1, 2, 3, 5]);
    });

    describe("罠に入り、出せる車が無くなった場合", () => {
      beforeEach(() => {
        for (const carId of [0, 4, 2]) {
          act(() => result.current.exitCar(carId));
        }
      });

      test("詰みと、罠に入る前まで戻せることを返すこと", () => {
        expect(result.current.isStuck).toBe(true);
        expect(result.current.canRewindBeforeTrap).toBe(true);
      });

      test("罠に入る前まで戻すと、詰みを解き、何台戻しても待った1回と数え、罠の車を知らせること", () => {
        act(() => result.current.rewindBeforeTrap());

        expect(result.current.state.parkedCarIds).toEqual(allCarIds);
        expect(result.current.isStuck).toBe(false);
        expect(result.current.session).toMatchObject({
          undoCount: 1,
          trapCount: 1,
        });
        expect(result.current.operation).toMatchObject({
          type: "rewound",
          trapCarId: 0,
        });
      });
    });

    describe("全員を送り出した場合", () => {
      beforeEach(() => {
        act(() => result.current.exitCar(0));
        act(() => result.current.undo());
        for (const carId of solution) {
          act(() => result.current.exitCar(carId));
        }
      });

      test("クリア演出へ進み、罠に入った回数を含む結果を返すこと", () => {
        expect(result.current.status).toBe("cleared");
        expect(result.current.progress).toBe("clearing");
        expect(result.current.result).toMatchObject({
          exitCount: 7,
          trapCount: 1,
          trapMoveNumbers: [1],
          undoCount: 1,
          speedReference: { carCount: 6, passengerCount: 12, trapWeight: 2 },
        });
      });

      test("演出を終えると結果へ進むこと", () => {
        act(() => result.current.completeClearAnimation());

        expect(result.current.progress).toBe("result");
      });
    });

    test("盤面を戻すと最初の盤面に戻し、回数を数えること", () => {
      act(() => result.current.exitCar(4));
      act(() => result.current.restart());

      expect(result.current.state.parkedCarIds).toEqual(allCarIds);
      expect(result.current.session.restartCount).toBe(1);
      expect(result.current.operation).toBeNull();
    });

    test("新しい問題は始めたレベルの問題集から選ぶこと", () => {
      vi.spyOn(problemSeed, "createProblemSeed").mockReturnValue("next");

      act(() => result.current.startNewProblem());

      expect(result.current.problemIdentity).toEqual(
        selectShuttleParkingProblemForDifficulty("2", "next").identity,
      );
    });
  });
});
