import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import {
  _private as gameOrderPrivate,
  gameSelectionOrderSetting,
} from "@/features/settings/game-selection-order-setting";
import { GameSelectionOrderPanel } from "@/features/settings/SettingsDialog/GameSelectionOrderPanel";

const games = [
  { id: "water-sort", name: "ウォーターソート" },
  { id: "nanpure", name: "ナンプレ" },
];
const gameIds = games.map(({ id }) => id);

function renderPanel() {
  render(
    <GameCatalogProvider games={games}>
      <GameSelectionOrderPanel />
    </GameCatalogProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  gameOrderPrivate.resetCache();
});

describe("GameSelectionOrderPanel", () => {
  describe("初期順で全パズルを表示している場合", () => {
    beforeEach(() => {
      renderPanel();
    });

    test("パズルの並びを操作できるつまみを表示すること", () => {
      const list = screen.getByRole("list", { name: "パズルの並び順" });

      const items = within(list).getAllByRole("listitem");

      expect(items).toHaveLength(2);
      expect(
        screen.getByRole("button", { name: "ナンプレを並び替え" }),
      ).toBeTruthy();
      expect(gameSelectionOrderSetting.getSnapshot()).toEqual([]);
    });

    test("パズルを非表示にすると、一覧に残したまま非表示として保存し、最後の1件を非表示にできなくすること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "ナンプレを非表示にする" }),
      );

      const list = screen.getByRole("list", { name: "パズルの並び順" });
      const lastHideButton = screen.getByRole("button", {
        name: "ウォーターソートを非表示にする",
      });

      expect(within(list).getAllByRole("listitem")).toHaveLength(2);
      expect(gameSelectionOrderSetting.getHiddenSnapshot()).toEqual([
        "nanpure",
      ]);
      expect(lastHideButton.hasAttribute("disabled")).toBe(true);
    });
  });

  describe("並び替えたうえでパズルを非表示にしている場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setOrder(["nanpure", "water-sort"]);
      gameSelectionOrderSetting.setGameHidden("nanpure", true, gameIds);
      renderPanel();
    });

    test("表示にすると非表示を解き、ほかのパズルを非表示にできるようにすること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "ナンプレを表示にする" }),
      );

      const hideButton = screen.getByRole("button", {
        name: "ウォーターソートを非表示にする",
      });

      expect(gameSelectionOrderSetting.getHiddenSnapshot()).toEqual([]);
      expect(hideButton.hasAttribute("disabled")).toBe(false);
    });

    test("すべて表示に戻しても、並び替えは保持すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "すべて表示" }));

      const order = gameSelectionOrderSetting.getSnapshot();
      const hidden = gameSelectionOrderSetting.getHiddenSnapshot();

      expect(order).toEqual(["nanpure", "water-sort"]);
      expect(hidden).toEqual([]);
    });

    test("初期順に戻すと、保存した並びを消すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "初期順に戻す" }));

      const order = gameSelectionOrderSetting.getSnapshot();

      expect(order).toEqual([]);
    });
  });
});
