import { cleanup, render } from "@testing-library/react";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";

afterEach(cleanup);

function listRunCounts(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-run-count]")].map(
    (element) => element.textContent ?? "",
  );
}

describe("ShuttleParkingQueue", () => {
  test("2人以上残っている塊にだけ人数の数字を重ねること", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={["a", "a", "b", "c", "c", "c"]}
        boardedCount={0}
      />,
    );

    expect(listRunCounts(container)).toEqual(["2", "3"]);
  });

  test("塊の残りが1人になったら数字を消すこと", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={["a", "a", "b", "c", "c", "c"]}
        boardedCount={1}
      />,
    );

    expect(listRunCounts(container)).toEqual(["3"]);
  });
});
