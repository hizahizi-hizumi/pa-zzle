import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createRef } from "react";
import { MemoryRouter } from "react-router";

import { GameHomeMenu } from "@/app/game-home/GameHomeScreen/GameHomeMenu";
import { _private } from "@/features/settings/home-screen-guide";

afterEach(() => cleanup());

describe("GameHomeMenu", () => {
  describe("絞り込みの条件をかけている場合", () => {
    beforeEach(() => {
      render(
        <MemoryRouter>
          <GameHomeMenu
            gameId="nanpure"
            buttonRef={createRef()}
            filterConditionCount={2}
            onChoose={vi.fn()}
          />
        </MemoryRouter>,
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

  describe("絞り込みの条件をかけていない場合", () => {
    beforeEach(() => {
      render(
        <MemoryRouter>
          <GameHomeMenu
            gameId="nanpure"
            buttonRef={createRef()}
            filterConditionCount={0}
            onChoose={vi.fn()}
          />
        </MemoryRouter>,
      );
    });

    test("メニューを開くと、開いていたゲームを渡す設定の項目を並べること", () => {
      fireEvent.pointerDown(screen.getByRole("button", { name: "メニュー" }), {
        button: 0,
        ctrlKey: false,
      });
      const settings = screen.getByRole("menuitem", { name: "設定" });

      expect(settings.getAttribute("href")).toBe("/settings?game=nanpure");
    });
  });

  describe("ホーム画面に追加する手順をまだ開いていないスマートフォンの場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      render(
        <MemoryRouter>
          <GameHomeMenu
            gameId="nanpure"
            buttonRef={createRef()}
            filterConditionCount={0}
            onChoose={vi.fn()}
          />
        </MemoryRouter>,
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
      _private.resetCache();
    });

    test("メニューのボタンに未読の印を付けること", () => {
      const button = screen.getByRole("button", { name: "メニュー" });
      const dot = within(button).queryByRole("img", { name: "未読" });

      expect(dot).toBeTruthy();
    });
  });
});
