import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { goalThreadCount } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";

function countThreads(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll("[data-thread]").length;
}

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(<GoalPlayback />);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  test("何も引いていない盤面から始めること", () => {
    const threadCount = countThreads();

    expect(threadCount).toBe(0);
  });

  test("飛ばすと、首飾りができた姿を見せること", () => {
    // 読み上げ対象外なので role ではなくラベルで検索する。
    fireEvent.click(screen.getByLabelText("首飾りができた姿まで飛ばす"));
    const threadCount = countThreads();

    expect(threadCount).toBe(goalThreadCount);
  });
});
