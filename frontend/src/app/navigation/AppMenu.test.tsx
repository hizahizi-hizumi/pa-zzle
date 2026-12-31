import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppMenu } from "@/app/navigation/AppMenu";
import {
  _private,
  homeScreenGuide,
} from "@/features/settings/home-screen-guide";

function renderMenu() {
  render(
    <MemoryRouter>
      <AppMenu />
    </MemoryRouter>,
  );
}

function openMenu() {
  fireEvent.pointerDown(screen.getByRole("button", { name: "メニュー" }), {
    button: 0,
    ctrlKey: false,
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  _private.resetCache();
});

describe("AppMenu", () => {
  describe("手順を出さない端末の場合", () => {
    beforeEach(() => {
      renderMenu();
    });

    test("押すと、設定とこのアプリについてへの入口を並べること", () => {
      openMenu();
      const items = screen.getAllByRole("menuitem");

      expect(
        items.map((item) => [item.textContent, item.getAttribute("href")]),
      ).toEqual([
        ["設定", "/settings"],
        ["このアプリについて", "/about"],
      ]);
    });
  });

  describe("ホーム画面に追加する手順をまだ開いていないスマートフォンの場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      renderMenu();
    });

    test("メニューのボタンに未読の印を付けること", () => {
      const button = screen.getByRole("button", { name: "メニュー" });
      const dot = within(button).queryByRole("img", { name: "未読" });

      expect(dot).toBeTruthy();
    });

    test("押すと、未読の印を付けた手順への入口を並べること", () => {
      openMenu();
      const item = screen.getByRole("menuitem", { name: /^ホーム画面に追加/ });
      const dot = within(item).queryByRole("img", { name: "未読" });

      expect(item.getAttribute("href")).toBe("/home-screen");
      expect(dot).toBeTruthy();
    });
  });

  describe("ホーム画面に追加する手順を開いたことがあるスマートフォンの場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      homeScreenGuide.markSeen();
      renderMenu();
    });

    test("押すと、手順への入口を未読の印を付けずに並べること", () => {
      openMenu();
      const item = screen.getByRole("menuitem", { name: "ホーム画面に追加" });

      expect(item).toBeTruthy();
    });
  });
});
