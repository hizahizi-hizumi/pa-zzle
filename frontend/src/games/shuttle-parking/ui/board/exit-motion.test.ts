import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_MS,
  SHUTTLE_PARKING_EXIT_MS,
} from "@/games/shuttle-parking/play/exit-timeline";
import { findShuttleParkingExitMotion } from "@/games/shuttle-parking/ui/board/exit-motion";

describe("findShuttleParkingExitMotion", () => {
  test("出した車の走行、1人ずつの乗車の順に返し、出発の間と終わりは何も移さないこと", () => {
    const timeline = createShuttleParkingExitTimeline(
      {
        parkedCarIds: [1],
        waitingCars: [{ carId: 0, seatedCount: 1 }],
        boardedCount: 4,
      },
      1,
      [
        { type: "boarded", carId: 1, passengerIndex: 4 },
        { type: "boarded", carId: 1, passengerIndex: 5 },
        { type: "departed", carId: 1 },
      ],
    );

    const motions = timeline.frames.map((frame) =>
      findShuttleParkingExitMotion(timeline, frame),
    );

    expect(motions).toEqual([
      {
        type: "driving",
        startMs: 0,
        durationMs: SHUTTLE_PARKING_EXIT_MS,
        carId: 1,
        bayIndex: 1,
      },
      {
        type: "boarding",
        startMs: SHUTTLE_PARKING_EXIT_MS,
        durationMs: SHUTTLE_PARKING_BOARD_MS,
        passengerIndex: 4,
        carId: 1,
        bayIndex: 1,
        seat: 0,
      },
      {
        type: "boarding",
        startMs: SHUTTLE_PARKING_EXIT_MS + SHUTTLE_PARKING_BOARD_MS,
        durationMs: SHUTTLE_PARKING_BOARD_MS,
        passengerIndex: 5,
        carId: 1,
        bayIndex: 1,
        seat: 1,
      },
      null,
      null,
      null,
    ]);
  });
});
