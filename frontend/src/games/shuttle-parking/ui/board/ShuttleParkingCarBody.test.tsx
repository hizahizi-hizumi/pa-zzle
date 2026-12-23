import { cleanup, render } from "@testing-library/react";
import type { ShuttleParkingCapacity } from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingCarBody } from "@/games/shuttle-parking/ui/board/ShuttleParkingCarBody";

afterEach(cleanup);

describe("ShuttleParkingCarBody", () => {
  test("駐車場の車は、屋根に定員の数字を書き、座席を見せないこと", () => {
    const { container } = render(
      <ShuttleParkingCarBody
        car={{ capacity: 4, color: "a" }}
        front="top"
        roof={{ type: "closed" }}
      />,
    );

    expect(container.querySelector("[data-capacity]")?.textContent).toBe("4");
    expect(container.querySelectorAll("[data-seat]")).toHaveLength(0);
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
          car={{
            capacity: capacity satisfies ShuttleParkingCapacity,
            color: "a",
          }}
          front="right"
          roof={{ type: "open", seatedCount }}
        />,
      );

      expect(
        [...container.querySelectorAll("[data-seat]")].map((seat) =>
          seat.getAttribute("data-seat"),
        ),
      ).toEqual(expected);
    },
  );
});
