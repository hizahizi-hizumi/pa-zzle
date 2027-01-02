import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PipePuzzleInputModeToggle } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle";

afterEach(cleanup);

describe("PipePuzzleInputModeToggle", () => {
  const onChange = vi.fn();

  beforeEach(() => {
    onChange.mockClear();
    render(
      <PipePuzzleInputModeToggle
        inputMode="turn"
        disabled={false}
        onChange={onChange}
      />,
    );
  });

  test("今の側だけを、押されたボタンとして示すこと", () => {
    const pressed = screen
      .getAllByRole("button", { pressed: true })
      .map((button) => button.textContent);

    expect(pressed).toEqual(["回す"]);
  });

  test("「固定」を押すと、固定に切り替えたと知らせること", () => {
    fireEvent.click(screen.getByRole("button", { name: "固定" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("lock");
  });
});
