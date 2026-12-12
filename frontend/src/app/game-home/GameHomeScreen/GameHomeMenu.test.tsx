import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";

import { GameHomeMenu } from "@/app/game-home/GameHomeScreen/GameHomeMenu";

afterEach(() => cleanup());

describe("GameHomeMenu", () => {
  describe("絞り込みの条件をかけている場合", () => {
    beforeEach(() => {
      render(
        <GameHomeMenu
          buttonRef={createRef()}
          filterConditionCount={2}
          onChoose={vi.fn()}
        />,
      );
    });

    test("メニューを開くと、絞り込みの項目に条件の数を示すこと", () => {
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "メニュー、絞り込みの条件2つ" }),
        { button: 0, ctrlKey: false },
      );

      const filterItem = screen.getByRole("menuitem", { name: /^絞り込み/ });

      expect(filterItem.getAttribute("aria-label")).toBe("絞り込み、条件2つ");
      expect(filterItem.textContent).toBe("絞り込み2");
    });
  });
});
