import { renderHook } from "@testing-library/react";
import { SHUTTLE_PARKING_CATCH_UP_MS } from "@/games/shuttle-parking/play/exit-schedule";
import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_DELAY_MS,
} from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import { useShuttleParkingArrival } from "@/games/shuttle-parking/ui/board/use-arrival";

function exitCar(id: number, startedAt: number): ShuttleParkingOperation {
  return {
    id,
    type: "exited",
    carId: id,
    startedAt,
    timeline: createShuttleParkingExitTimeline(
      { parkedCarIds: [id], waitingCars: [], boardedCount: 0 },
      id,
      [
        { type: "boarded", passengerIndex: 0, carId: id },
        { type: "boarded", passengerIndex: 1, carId: id },
        { type: "departed", carId: id },
      ],
    ),
  };
}

const pressedBlocked: ShuttleParkingOperation = {
  id: 9,
  type: "blocked",
  carId: 9,
  reason: "dead-end",
};

function renderArrival(opened: ShuttleParkingOperation | null) {
  return renderHook(({ operation }) => useShuttleParkingArrival(operation), {
    initialProps: { operation: opened },
  });
}

describe("useShuttleParkingArrival", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("車を出したら、最初の人が乗るまで示すこと", () => {
    const { result, rerender } = renderArrival(null);

    rerender({ operation: exitCar(1, 1_000) });

    expect(result.current).toEqual({
      carId: 1,
      shownMs: SHUTTLE_PARKING_BOARD_DELAY_MS,
    });
  });

  test("出せない車を押しても、出した車を示し続けること", () => {
    const { result, rerender } = renderArrival(null);
    rerender({ operation: exitCar(1, 1_000) });
    const beforePress = result.current;

    rerender({ operation: pressedBlocked });

    expect(result.current).toEqual(beforePress);
    expect(result.current).not.toBeNull();
  });

  test("前の車を見せている間に出した車は、前の車を見せ終えて最初の人が乗るまで示すこと", () => {
    const { result, rerender } = renderArrival(null);
    rerender({ operation: exitCar(1, 1_000) });

    rerender({ operation: exitCar(2, 1_100) });

    expect(result.current?.carId).toBe(2);
    expect(result.current?.shownMs).toBeCloseTo(
      SHUTTLE_PARKING_CATCH_UP_MS + SHUTTLE_PARKING_BOARD_DELAY_MS,
    );
  });

  test("待ったをしたら、示すのをやめること", () => {
    const { result, rerender } = renderArrival(null);
    rerender({ operation: exitCar(1, 1_000) });

    rerender({ operation: null });

    expect(result.current).toBeNull();
  });

  test("開き直す前に出した車は、その後に出せない車を押しても示さないこと", () => {
    const { result, rerender } = renderArrival(exitCar(1, 1_000));
    const opened = result.current;

    rerender({ operation: pressedBlocked });

    expect(opened).toBeNull();
    expect(result.current).toBeNull();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
    });

    test("続けて出しても、前の車を待つ分を足さないこと", () => {
      const { result, rerender } = renderArrival(null);
      rerender({ operation: exitCar(1, 1_000) });

      rerender({ operation: exitCar(2, 1_100) });

      expect(result.current).toEqual({
        carId: 2,
        shownMs: SHUTTLE_PARKING_BOARD_DELAY_MS,
      });
    });
  });
});
