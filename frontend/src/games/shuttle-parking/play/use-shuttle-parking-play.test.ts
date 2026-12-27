import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import * as problemSeed from "@/games/problem-seed";
import { useShuttleParkingPlay } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingIdentifiedProblem } from "@/games/shuttle-parking/problem/problem";
import { createShuttleParkingProblemIdentity } from "@/games/shuttle-parking/problem/problem";
import { selectShuttleParkingProblemForDifficulty } from "@/games/shuttle-parking/problem-selection";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

type HookResult = ReturnType<typeof useShuttleParkingPlay>;

// session.test.ts と同じ問題。車0・4の順に出すと手詰まりになる。
// 車4を待たせているときの車1は、すぐ手詰まりになるので出せない。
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
const given: ShuttleParkingIdentifiedProblem = {
  problem,
  identity: createShuttleParkingProblemIdentity(problem),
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

    test("出したらすぐ手詰まりになる車を押すと、盤面を変えずに知らせること", () => {
      act(() => result.current.exitCar(4));
      act(() => result.current.exitCar(1));

      expect(result.current.operation).toMatchObject({
        type: "blocked",
        carId: 1,
        reason: "dead-end",
      });
      expect(result.current.state.parkedCarIds).toEqual([0, 1, 2, 3, 5]);
    });

    test("出せる車が無くなると、手詰まりを返すこと", () => {
      for (const carId of [0, 4]) {
        act(() => result.current.exitCar(carId));
      }

      expect(result.current.isStuck).toBe(true);
    });

    describe("全員を送り出した場合", () => {
      beforeEach(() => {
        for (const carId of [0, 4]) {
          act(() => result.current.exitCar(carId));
        }
        act(() => result.current.undo());
        act(() => result.current.undo());
        for (const carId of solution) {
          act(() => result.current.exitCar(carId));
        }
      });

      test("クリア演出へ進み、手詰まりの回数を含む結果を返すこと", () => {
        expect(result.current.status).toBe("cleared");
        expect(result.current.progress).toBe("clearing");
        expect(result.current.result).toMatchObject({
          exitCount: 8,
          stuckCount: 1,
          undoCount: 2,
          speedReference: { carCount: 6, passengerCount: 12 },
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

  describe("車を1台出してから開き直した場合", () => {
    const problemId = createProblemId(given.identity);

    function openPlay() {
      return renderHook(() =>
        useShuttleParkingPlay("2", given, undefined, problemId),
      );
    }

    test("次の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      const opened = openPlay();
      act(() => opened.result.current.exitCar(solution[0]!));
      opened.unmount();
      const { result } = openPlay();
      const restored = result.current.operation;

      act(() => result.current.exitCar(solution[1]!));

      expect(restored).toMatchObject({ type: "exited", carId: solution[0] });
      expect(result.current.operation?.id).not.toBe(restored?.id);
    });
  });
});
