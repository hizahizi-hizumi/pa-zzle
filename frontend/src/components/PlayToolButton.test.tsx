import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PlayToolButton } from "@/components/PlayToolButton";

afterEach(() => {
  cleanup();
});

describe("PlayToolButton", () => {
  describe("押せない操作の場合", () => {
    const onClick = vi.fn();

    beforeEach(() => {
      onClick.mockReset();
      render(
        <PlayToolButton recessed unavailable onClick={onClick}>
          答える
        </PlayToolButton>,
      );
    });

    test("フォーカスを受けたまま、押しても何も起こさないこと", () => {
      const button = screen.getByRole("button", { name: "答える" });
      button.focus();
      fireEvent.click(button);

      expect(document.activeElement).toBe(button);
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(onClick).not.toHaveBeenCalled();
    });
  });
});
