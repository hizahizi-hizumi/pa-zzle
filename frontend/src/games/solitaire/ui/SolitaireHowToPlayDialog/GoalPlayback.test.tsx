import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { GoalPlayback } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/GoalPlayback";

function readFoundations(): (string | null)[] {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { name: /の組札、/, hidden: true })
    .map((button) => button.getAttribute("aria-label"));
}

afterEach(cleanup);

describe("GoalPlayback", () => {
  test("始まりの盤面から、4つの組札がどれも K になった盤面へ替えること", () => {
    render(<GoalPlayback />);
    const atStart = readFoundations();
    fireEvent.click(screen.getByLabelText("運び終えた姿まで飛ばす"));

    const atGoal = readFoundations();

    expect(atStart).toEqual([
      "♠の組札、なし",
      "♥の組札、なし",
      "♦の組札、なし",
      "♣の組札、なし",
    ]);
    expect(atGoal).toEqual([
      "♠の組札、♠K",
      "♥の組札、♥K",
      "♦の組札、♦K",
      "♣の組札、♣K",
    ]);
  });
});
