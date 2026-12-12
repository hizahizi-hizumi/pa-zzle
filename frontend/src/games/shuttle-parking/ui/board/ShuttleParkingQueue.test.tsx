import { cleanup, render } from "@testing-library/react";
import { ShuttleParkingQueue } from "@/games/shuttle-parking/ui/board/ShuttleParkingQueue";

afterEach(cleanup);

function listRunCounts(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-run-count]")].map(
    (element) => element.textContent ?? "",
  );
}

describe("ShuttleParkingQueue", () => {
  test("1人の塊にも、残っている人数の数字を重ねること", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={["a", "a", "b", "c", "c", "c"]}
        boardedCount={0}
      />,
    );

    expect(listRunCounts(container)).toEqual(["2", "1", "3"]);
  });

  test("乗り終えた塊の数字を消し、途中の塊は残りの人数にすること", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={["a", "a", "b", "c", "c", "c"]}
        boardedCount={4}
      />,
    );

    expect(listRunCounts(container)).toEqual(["2"]);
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

  test("塊が10以上の列では、5塊ごとに先頭から何塊目かを書き、乗った後も番号を動かさないこと", () => {
    const passengers = Array.from({ length: 12 }, (_, index) =>
      index % 2 === 0 ? ("a" as const) : ("b" as const),
    );
    const { container } = render(
      <ShuttleParkingQueue passengers={passengers} boardedCount={6} />,
    );

    const marks = [...container.querySelectorAll("[data-run-mark]")].map(
      (element) => element.textContent,
    );

    expect(marks).toEqual(["5", "10"]);
  });

  test("塊が10未満の列には、塊の番号を書かないこと", () => {
    const { container } = render(
      <ShuttleParkingQueue
        passengers={["a", "a", "b", "c", "c", "c"]}
        boardedCount={0}
      />,
    );

    expect(container.querySelector("[data-run-mark]")).toBeNull();
  });
});
