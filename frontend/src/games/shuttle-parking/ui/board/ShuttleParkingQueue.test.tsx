import { cleanup, render } from "@testing-library/react";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";

afterEach(cleanup);

const passengers = ["a", "a", "b", "c", "c", "c"] as const;

describe("ShuttleParkingQueue", () => {
  test("同じ色が続くまとまりごとに、1人ずつ並べること", () => {
    const { container } = render(
      <ShuttleParkingQueue passengers={passengers} boardedCount={0} />,
    );

    expect(
      [...container.querySelectorAll("[data-passenger-group]")].map(
        (group) => group.querySelectorAll("[data-passenger]").length,
      ),
    ).toEqual([2, 1, 3]);
  });

  test("乗った人がいても残りの人の並びを変えず、次に乗る人だけに印を付けること", () => {
    const { container, getByRole } = render(
      <ShuttleParkingQueue passengers={passengers} boardedCount={4} />,
    );

    expect(container.querySelectorAll("[data-passenger]")).toHaveLength(6);
    expect(
      [...container.querySelectorAll("[data-next-passenger]")].map((mark) =>
        mark.closest("[data-passenger]")?.getAttribute("data-passenger"),
      ),
    ).toEqual(["4"]);
    expect(
      getByRole("img", { name: "乗客の列 残り2人 先頭から 黄 黄" }),
    ).toBeTruthy();
  });
});
