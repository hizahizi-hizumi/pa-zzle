import { cleanup, render } from "@testing-library/react";
import type { ShuttleParkingCapacity } from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";

afterEach(cleanup);

function renderCapacityMark(
  capacity: ShuttleParkingCapacity,
  showCapacity: boolean,
): string | null {
  const { container } = render(
    <ShuttleParkingCarBody
      car={{ capacity, color: "a" }}
      orientation="horizontal"
      front="right"
      seatedCount={0}
      showCapacity={showCapacity}
    />,
  );
  return container.querySelector("[data-capacity-mark]")?.textContent ?? null;
}

describe("ShuttleParkingCarBody", () => {
  test.each([
    [2, "2"],
    [3, "3"],
    [4, "4"],
    [5, "5"],
  ] as const)(
    "定員%iの車に定員の数字として %s を重ねること",
    (capacity, mark) => {
      expect(renderCapacityMark(capacity, true)).toBe(mark);
    },
  );

  test("定員の数字を求めなければ重ねないこと", () => {
    expect(renderCapacityMark(5, false)).toBeNull();
  });
});
