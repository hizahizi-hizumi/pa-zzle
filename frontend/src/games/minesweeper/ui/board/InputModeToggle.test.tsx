import { render, screen, within } from "@testing-library/react";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";

describe("InputModeToggle", () => {
  beforeEach(() => {
    render(
      <InputModeToggle
        mode="reveal"
        flagCount={2}
        mineCount={10}
        onChange={vi.fn()}
      />,
    );
  });

  test("旗の側に、置いた旗の数と地雷の数を見せること", () => {
    const flagButton = within(screen.getByRole("button", { name: /^旗/ }));
    const counts = ["旗 2", "地雷 10"].map(
      (text) => flagButton.queryByText(text)?.textContent,
    );

    expect(counts).toEqual(["旗 2", "地雷 10"]);
  });
});
