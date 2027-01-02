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

  test("切り替えから指を離す前に盤へ触れたら、先に切り替えること", () => {
    const touch = { pointerType: "touch" };
    fireEvent.pointerDown(screen.getByRole("button", { name: "固定" }), {
      ...touch,
      pointerId: 1,
    });
    fireEvent.pointerDown(document.body, { ...touch, pointerId: 2 });

    expect(onChange).toHaveBeenCalledExactlyOnceWith("lock");
  });
});
