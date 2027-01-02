import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_DELAY_MS,
  SHUTTLE_PARKING_BOARD_INTERVAL_MS,
  SHUTTLE_PARKING_DEPART_DELAY_MS,
} from "@/games/shuttle-parking/play/exit-timeline";

describe("createShuttleParkingExitTimeline", () => {
  const before = {
    parkedCarIds: [1, 2],
    waitingCars: [{ carId: 0, seatedCount: 1 }],
    boardedCount: 3,
  };
  const timeline = createShuttleParkingExitTimeline(before, 2, [
    { type: "boarded", passengerIndex: 3, carId: 2 },
    { type: "boarded", passengerIndex: 4, carId: 0 },
    { type: "boarded", passengerIndex: 5, carId: 0 },
    { type: "departed", carId: 0 },
  ]);

  test("待機枠に入った姿・1人ずつ乗った姿・満席の車が消えた姿の順に並べること", () => {
    const shown = timeline.frames.map(({ waitingCars, boardedCount }) => [
      waitingCars.map(({ carId, seatedCount }) => `${carId}:${seatedCount}`),
      boardedCount,
    ]);

    expect(shown).toEqual([
      [["0:1", "2:0"], 3],
      [["0:1", "2:1"], 4],
      [["0:2", "2:1"], 5],
      [["0:3", "2:1"], 6],
      [["2:1"], 6],
    ]);
  });

  test("待機枠に入ってから1人ずつ同じ間隔で乗せ、満席の車を見せてから消すこと", () => {
    const steps = timeline.frames.map(
      ({ atMs }, index, frames) => atMs - (frames[index - 1]?.atMs ?? 0),
    );

    expect(steps).toEqual([
      0,
      SHUTTLE_PARKING_BOARD_DELAY_MS,
      SHUTTLE_PARKING_BOARD_INTERVAL_MS,
      SHUTTLE_PARKING_BOARD_INTERVAL_MS,
      SHUTTLE_PARKING_DEPART_DELAY_MS,
    ]);
    expect(timeline.durationMs).toBe(timeline.frames.at(-1)!.atMs);
  });
});
