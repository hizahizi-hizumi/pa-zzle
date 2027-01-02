import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PlayInputToggle } from "@/components/PlayInputToggle";

afterEach(cleanup);

describe("PlayInputToggle", () => {
  const onSelect = vi.fn();
  const firstFinger = { pointerId: 1, pointerType: "touch", isPrimary: true };
  const secondFinger = { pointerId: 2, pointerType: "touch", isPrimary: false };

  function renderToggle(disabled: boolean) {
    render(
      <PlayInputToggle
        accessibleName="置く物"
        options={[
          { value: "stone", content: "石" },
          { value: "wood", content: "木" },
        ]}
        selected="stone"
        disabled={disabled}
        onSelect={onSelect}
      />,
    );
  }

  beforeEach(() => {
    onSelect.mockReset();
  });

  describe("使える場合", () => {
    beforeEach(() => {
      renderToggle(false);
    });

    test("選んでいるほうだけを、押されたボタンとして示すこと", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.textContent);

      expect(pressed).toEqual(["石"]);
    });

    test("離す前に次の指が盤面へ触れたら、先に選ぶこと", () => {
      fireEvent.pointerDown(screen.getByText("木"), firstFinger);
      fireEvent.pointerDown(document.body, secondFinger);

      expect(onSelect).toHaveBeenCalledExactlyOnceWith("wood");
    });
  });

  describe("使えない場合", () => {
    beforeEach(() => {
      renderToggle(true);
    });

    test("押しても選ばないこと", () => {
      const wood = screen.getByText("木");
      fireEvent.pointerDown(wood, firstFinger);
      fireEvent.pointerUp(wood, firstFinger);
      fireEvent.click(wood);

      expect(onSelect).not.toHaveBeenCalled();
    });
  });
});
