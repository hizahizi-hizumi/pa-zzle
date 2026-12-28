import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { toggleRuleExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";

function getCell(position: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${position} `) });
}

function listMarkedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /灯 印$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(cleanup);

describe("TouchableExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel>
        <TouchableExample example={toggleRuleExample} />
      </HowToPlayExamplePanel>,
    );
  });

  test("前の指を離す前に次のマスへ触れても、2つとも押したことにすること", () => {
    const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
    const first = getCell("1行1列");
    const second = getCell("3行3列");
    fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
    fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
    fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
    fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

    const markedCells = listMarkedCells();

    expect(markedCells).toEqual(["1行1列", "3行3列"]);
  });
});
