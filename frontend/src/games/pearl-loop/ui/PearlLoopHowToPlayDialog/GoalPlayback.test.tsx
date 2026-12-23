import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { GoalPlayback } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";

function hasPart(attribute: string): boolean {
  return (
    screen
      .getByRole("img", { name: "ゴールの盤面" })
      .querySelector(`[${attribute}]`) !== null
  );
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
    const threaded = hasPart("data-thread");

    expect(threaded).toBe(false);
  });

  test("飛ばすと、首飾りができた姿を見せること", () => {
    // 読み上げ対象外なので role ではなくラベルで検索する。
    fireEvent.click(screen.getByLabelText("首飾りができた姿まで飛ばす"));
    const gathered = hasPart("data-necklace-thread");

    expect(gathered).toBe(true);
  });
});
