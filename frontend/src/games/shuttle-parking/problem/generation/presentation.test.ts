import { isShuttleParkingPresentable } from "@/games/shuttle-parking/problem/generation/presentation";
import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import type {
  ShuttleParkingCar,
  ShuttleParkingColor,
} from "@/games/shuttle-parking/puzzle/lot";

function createProblem(
  horizontalCarCount: number,
  passengers: readonly ShuttleParkingColor[],
): ShuttleParkingProblem {
  const cars = Array.from(
    { length: 8 },
    (_, index): ShuttleParkingCar => ({
      row: index,
      column: 0,
      orientation: index < horizontalCarCount ? "horizontal" : "vertical",
      capacity: 2,
      color: "a",
    }),
  );
  return {
    lot: { size: 11, openSides: ["top", "right"], cars },
    passengers,
    bayCount: 4,
  };
}

/** 1人ずつ色が替わる、いちばん幅を取る列。 */
function createAlternatingQueue(length: number): ShuttleParkingColor[] {
  return Array.from({ length }, (_, index) => (index % 2 === 0 ? "a" : "b"));
}

describe("isShuttleParkingPresentable", () => {
  test.each([
    [1, false],
    [2, true],
    [6, true],
    [7, false],
  ])(
    "8台のうち横向きが%d台の駐車場は、出してよいかを%sとすること",
    (horizontalCarCount, expected) => {
      const presentable = isShuttleParkingPresentable(
        createProblem(horizontalCarCount, ["a", "a"]),
      );

      expect(presentable).toBe(expected);
    },
  );

  // 幅320の端末の1段には、1人のまとまりが24個入る。
  test.each([
    [72, true],
    [73, false],
  ])(
    "1人ずつ色が替わる%d人の列は、出してよいかを%sとすること",
    (length, expected) => {
      const presentable = isShuttleParkingPresentable(
        createProblem(4, createAlternatingQueue(length)),
      );

      expect(presentable).toBe(expected);
    },
  );
});
