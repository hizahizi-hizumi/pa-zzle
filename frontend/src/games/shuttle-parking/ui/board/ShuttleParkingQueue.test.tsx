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

  test("2桁の人数だけを暗い札に載せ、1桁の人数と見分けられるようにすること", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={[
          ...Array.from({ length: 9 }, () => "a" as const),
          ...Array.from({ length: 10 }, () => "b" as const),
        ]}
        boardedCount={0}
      />,
    );

    const twoDigit = [
      ...container.querySelectorAll("[data-run-count][data-two-digit]"),
    ].map((element) => element.textContent);

    expect(listRunCounts(container)).toEqual(["9", "10"]);
    expect(twoDigit).toEqual(["10"]);
  });
});
