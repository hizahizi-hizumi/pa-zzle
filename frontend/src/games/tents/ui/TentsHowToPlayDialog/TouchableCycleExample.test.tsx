import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  backwardCycleFigure,
  forwardCycleFigure,
  type TentsCycleFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { TouchableCycleExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableCycleExample";

afterEach(cleanup);

function renderExample(figure: TentsCycleFigure): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableCycleExample figure={figure} />
    </HowToPlayExamplePanel>,
  );
}

function getCell(): HTMLElement {
  return screen.getByRole("button", { name: /^1行1列/ });
}

function readOrder(): string | null {
  return screen
    .getByRole("img", { name: /の順に変わる/ })
    .getAttribute("aria-label");
}

function countHints(): number {
  return document.querySelectorAll("[data-hint-cells]").length;
}

describe("TouchableCycleExample", () => {
  test("押すたびに図の順どおりに変わり、赤くせず、手がかりを出したままにすること", () => {
    renderExample(forwardCycleFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.click(getCell());
      return [getCell().getAttribute("aria-label"), countHints()];
    });

    expect(names).toEqual([
      ["1行1列 テント", 1],
      ["1行1列 草", 1],
      ["1行1列 空き地", 1],
    ]);
  });

  test("図の読み上げに、順と今の姿を入れること", () => {
    renderExample(forwardCycleFigure);
    fireEvent.click(getCell());

    const order = readOrder();

    expect(order).toBe(
      "押すたびに空き地、テント、草、空き地の順に変わる。今はテント",
    );
  });

  test("右クリックでは、図の順どおりに逆へ変わること", () => {
    renderExample(backwardCycleFigure);

    const names = [1, 2, 3].map(() => {
      fireEvent.contextMenu(getCell());
      return getCell().getAttribute("aria-label");
    });

    expect(names).toEqual(["1行1列 草", "1行1列 テント", "1行1列 空き地"]);
    expect(readOrder()).toBe(
      "右クリックでは空き地、草、テント、空き地の順に変わる。今は空き地",
    );
  });
});
