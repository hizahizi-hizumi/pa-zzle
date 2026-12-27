import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listShuttleParkingPoolProblemIds } from "@/games/shuttle-parking/problem/problem-pool";
import {
  canSelectShuttleParkingProblemById,
  selectShuttleParkingProblemById,
} from "@/games/shuttle-parking/problem-selection";

describe("selectShuttleParkingProblemById", () => {
  const [problemId] = listShuttleParkingPoolProblemIds("2");

  test("問題IDの問題を復元すること", () => {
    const selected = selectShuttleParkingProblemById("2", problemId!);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
    expect(canSelectShuttleParkingProblemById("2", problemId!)).toBe(true);
  });

  test("問題集に無い問題IDには null を返すこと", () => {
    const selected = selectShuttleParkingProblemById("2", "unknown");

    expect(selected).toBeNull();
    expect(canSelectShuttleParkingProblemById("2", "unknown")).toBe(false);
  });
});
