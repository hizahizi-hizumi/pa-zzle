import { act, cleanup, renderHook } from "@testing-library/react";
import type { ShuttleParkingExitedOperation } from "@/games/shuttle-parking/play/exit-schedule";
import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_DELAY_MS,
} from "@/games/shuttle-parking/play/exit-timeline";
import { useShuttleParkingExitPlayback } from "@/games/shuttle-parking/ui/board/use-exit-playback";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const BAY_COUNT = 2;

const timeline = createShuttleParkingExitTimeline(
  { parkedCarIds: [0], waitingCars: [], boardedCount: 0 },
  0,
  [
    { type: "boarded", passengerIndex: 0, carId: 0 },
    { type: "boarded", passengerIndex: 1, carId: 0 },
    { type: "departed", carId: 0 },
  ],
);

function createOperation(startedAt: number): ShuttleParkingExitedOperation {
  return { id: 1, type: "exited", carId: 0, timeline, startedAt };
}

describe("useShuttleParkingExitPlayback", () => {
  describe("動かせる環境の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({
        now: 10_000,
        toFake: ["setTimeout", "clearTimeout", "Date"],
      });
    });

    test("待機枠に入った姿から始め、時刻どおりに進み、終えたら今の状態に戻すこと", () => {
      const { result } = renderHook(() =>
        useShuttleParkingExitPlayback(createOperation(10_000), BAY_COUNT),
      );
      const first = result.current;
      act(() => {
        vi.advanceTimersByTime(SHUTTLE_PARKING_BOARD_DELAY_MS);
      });
      const boarded = result.current;
      act(() => {
        vi.advanceTimersByTime(timeline.durationMs);
      });

      expect(first).toBe(timeline.frames[0]);
      expect(boarded).toBe(timeline.frames[1]);
      expect(result.current).toBeNull();
    });

    test("前の車の乗車を見せている間に次の車を出しても、次の車をすぐ待機枠に入れること", () => {
      const { result, rerender } = renderHook(
        ({ operation }) => useShuttleParkingExitPlayback(operation, BAY_COUNT),
        { initialProps: { operation: createOperation(10_000) } },
      );
      act(() => {
        vi.advanceTimersByTime(100);
      });

      rerender({ operation: { ...createOperation(10_100), id: 2, carId: 7 } });

      expect(result.current?.waitingCars.map(({ carId }) => carId)).toEqual([
        0, 7,
      ]);
    });

    test("前の車の乗車を見せている間に、誰も乗らない車を出しても、すぐ待機枠に入れること", () => {
      const { result, rerender } = renderHook(
        ({ operation }) => useShuttleParkingExitPlayback(operation, BAY_COUNT),
        { initialProps: { operation: createOperation(10_000) } },
      );
      act(() => {
        vi.advanceTimersByTime(100);
      });
      const emptyTimeline = createShuttleParkingExitTimeline(
        { parkedCarIds: [7], waitingCars: [], boardedCount: 2 },
        7,
        [],
      );

      rerender({
        operation: {
          ...createOperation(10_100),
          id: 2,
          carId: 7,
          timeline: emptyTimeline,
        },
      });

      expect(result.current?.waitingCars.map(({ carId }) => carId)).toEqual([
        0, 7,
      ]);
    });

    test("途中で時計が戻っても、最後には今の状態に戻すこと", () => {
      const { result } = renderHook(() =>
        useShuttleParkingExitPlayback(createOperation(10_000), BAY_COUNT),
      );
      act(() => {
        vi.advanceTimersByTime(timeline.durationMs - 1);
      });
      vi.setSystemTime(10_000 + timeline.durationMs - 50);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      const early = result.current;
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(early).not.toBeNull();
      expect(result.current).toBeNull();
    });

    test("作り直しても、出庫した時刻からの続きを見せること", () => {
      const { result } = renderHook(() =>
        useShuttleParkingExitPlayback(
          createOperation(10_000 - SHUTTLE_PARKING_BOARD_DELAY_MS),
          BAY_COUNT,
        ),
      );

      expect(result.current).toBe(timeline.frames[1]);
    });

    test("時計が出庫した時刻より前に戻ったら、待たずに今の状態を見せること", () => {
      const { result } = renderHook(() =>
        useShuttleParkingExitPlayback(
          createOperation(10_000 + 3_600_000),
          BAY_COUNT,
        ),
      );

      expect(result.current).toBeNull();
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
    });

    test("動かさずに今の状態を見せること", () => {
      const { result } = renderHook(() =>
        useShuttleParkingExitPlayback(createOperation(Date.now()), BAY_COUNT),
      );

      expect(result.current).toBeNull();
    });
  });
});
