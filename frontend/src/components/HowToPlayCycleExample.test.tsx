import { cleanup, render, screen } from "@testing-library/react";

import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";

afterEach(cleanup);

function renderCycle({ returns }: { returns: boolean }) {
  render(
    <HowToPlayCycleExample
      frameCount={3}
      renderFrame={(index, current) => (
        <span data-frame={index} data-current={current || undefined} />
      )}
      currentFrame={1}
      arrowDirection="right"
      returns={returns}
      label="空き、0、1の順に変わる。今は0"
      example={<button type="button">触れるマス</button>}
    />,
  );
}

describe("HowToPlayCycleExample", () => {
  test("巡る順の図を1枚の絵として読み上げ、触れる例は押せるまま置くこと", () => {
    renderCycle({ returns: false });

    const figure = screen.getByRole("img", {
      name: "空き、0、1の順に変わる。今は0",
    });

    expect(figure).toBeDefined();
    expect(screen.getByRole("button", { name: "触れるマス" })).toBeDefined();
  });

  test("今の姿にあたる姿だけを、今の姿として描かせること", () => {
    renderCycle({ returns: false });

    const current = Array.from(
      document.querySelectorAll("[data-frame]"),
      (frame) => frame.hasAttribute("data-current"),
    );

    expect(current).toEqual([false, true, false]);
  });

  test("戻る線を引くときだけ、図に2段目を取ること", () => {
    renderCycle({ returns: true });

    const figure = screen.getByRole("img");

    expect(figure.className).toContain("grid-rows-[auto_auto]");
  });
});
