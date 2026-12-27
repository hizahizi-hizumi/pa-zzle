import { cleanup, render } from "@testing-library/react";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";

afterEach(cleanup);

function listSeats(container: HTMLElement): (string | null)[] {
  return [...container.querySelectorAll("[data-seat]")].map((seat) =>
    seat.getAttribute("data-seat"),
  );
}

describe("ShuttleParkingCarBody", () => {
  test("駐車場の車は、定員の数だけ空いた席を見せること", () => {
    const { container } = render(
      <ShuttleParkingCarBody
        car={{ capacity: 4, color: "a" }}
        front="top"
        place={{ type: "lot" }}
      />,
    );

    expect(listSeats(container)).toEqual(["empty", "empty", "empty", "empty"]);
  });

  test.each([
    [2, 0, ["empty", "empty"]],
    [5, 3, ["taken", "taken", "taken", "empty", "empty"]],
    [3, 3, ["taken", "taken", "taken"]],
  ] as const)(
    "待機枠の定員%iの車に%i人が乗っているとき、前の席から順に埋めて見せること",
    (capacity, seatedCount, expected) => {
      const { container } = render(
        <ShuttleParkingCarBody
          car={{ capacity, color: "a" }}
          front="right"
          place={{ type: "bay", seatedCount }}
        />,
      );

      expect(listSeats(container)).toEqual(expected);
    },
  );
});
