import {
  addToShuttleParkingExitSchedule,
  SHUTTLE_PARKING_CATCH_UP_MS,
  type ShuttleParkingExitedOperation,
} from "@/games/shuttle-parking/play/exit-schedule";
import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_EXIT_MS,
} from "@/games/shuttle-parking/play/exit-timeline";

function exitCar(id: number, startedAt: number): ShuttleParkingExitedOperation {
  return {
    id,
    type: "exited",
    carId: id,
    side: "top",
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

describe("addToShuttleParkingExitSchedule", () => {
  const first = addToShuttleParkingExitSchedule([], exitCar(1, 1_000));

  test("見せている途中に次の車を出したら、残りを飛ばさず、次の車が着く前に見せ終えること", () => {
    const both = addToShuttleParkingExitSchedule(first, exitCar(2, 1_500));

    expect(both.map(({ operation }) => operation.id)).toEqual([1, 2]);
    expect(both[0]!.times).toHaveLength(first[0]!.times.length);
    expect(both[0]!.times.at(-1)).toBe(1_500 + SHUTTLE_PARKING_CATCH_UP_MS);
    expect(both[1]!.times[1]).toBe(1_500 + SHUTTLE_PARKING_EXIT_MS);
  });

  test("3台を続けて出しても、前の車を見せ終えてから次の車が待機枠に着くこと", () => {
    const schedule = [
      exitCar(1, 1_000),
      exitCar(2, 1_100),
      exitCar(3, 1_200),
    ].reduce(
      addToShuttleParkingExitSchedule,
      [] as ReturnType<typeof addToShuttleParkingExitSchedule>,
    );

    expect(schedule).toHaveLength(3);
    expect(schedule[0]!.times.at(-1)).toBeLessThanOrEqual(
      schedule[1]!.times[1]!,
    );
    expect(schedule[1]!.times.at(-1)).toBeLessThanOrEqual(
      schedule[2]!.times[1]!,
    );
  });

  test("見せ終えた出庫は残さず、もう終わる動きを引き延ばさないこと", () => {
    const endTime = first[0]!.times.at(-1)!;

    const nearlyDone = addToShuttleParkingExitSchedule(
      first,
      exitCar(2, endTime - 10),
    );
    const done = addToShuttleParkingExitSchedule(first, exitCar(2, endTime));

    expect(nearlyDone[0]!.times).toEqual(first[0]!.times);
    expect(done.map(({ operation }) => operation.id)).toEqual([2]);
  });

  test("出せない車を押しても、続きを見せること", () => {
    const blocked = addToShuttleParkingExitSchedule(first, {
      id: 2,
      type: "blocked",
      carId: 3,
      reason: "dead-end",
    });

    expect(blocked).toBe(first);
  });

  test("盤面を戻したら、続きを打ち切ること", () => {
    const undone = addToShuttleParkingExitSchedule(first, null);

    expect(undone).toEqual([]);
  });
});
