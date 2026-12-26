import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { MinesweeperClearAnimation } from "@/games/minesweeper/ui/board/clear/MinesweeperClearAnimation";

describe("MinesweeperClearAnimation", () => {
  const onComplete = vi.fn();
  const originalAnimate = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "animate",
  );
  const animatedElements: Element[] = [];

  beforeEach(() => {
    onComplete.mockReset();
    animatedElements.length = 0;
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: function recordAnimation(this: Element) {
        animatedElements.push(this);
        return { finished: new Promise(() => {}), cancel: vi.fn() };
      },
    });
  });

  afterEach(() => {
    if (originalAnimate) {
      Object.defineProperty(Element.prototype, "animate", originalAnimate);
    } else {
      Reflect.deleteProperty(Element.prototype, "animate");
    }
  });

  test("完成演出では、盤面全体を動かさず、開いたマスと地雷の絵だけを動かすこと", () => {
    render(
      <MinesweeperClearAnimation active onComplete={onComplete}>
        <button
          type="button"
          data-cell-state="steppedMine"
          aria-label="踏んだ地雷"
        >
          <svg aria-hidden="true" />
        </button>
        <button type="button" data-cell-state="mine" aria-label="地雷">
          <svg aria-hidden="true" />
        </button>
        <button type="button" data-cell-state="revealed" aria-label="開示済み">
          1
        </button>
      </MinesweeperClearAnimation>,
    );
    const mine = screen.getByRole("button", { name: "地雷" });
    const revealedCell = screen.getByRole("button", { name: "開示済み" });

    expect(animatedElements).toEqual([mine.querySelector("svg"), revealedCell]);
  });
});
