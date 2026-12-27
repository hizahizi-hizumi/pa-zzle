import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { GameSelectionOrderPanel } from "@/features/settings/GameSelectionOrderPanel";
import {
  _private as gameOrderPrivate,
  gameSelectionOrderSetting,
} from "@/features/settings/game-selection-order-setting";

const games = [
  { id: "water-sort", name: "ウォーターソート" },
  { id: "nanpure", name: "ナンプレ" },
];
const gameIds = games.map(({ id }) => id);

function renderPanel() {
  render(
    <GameCatalogProvider games={games}>
      <GameSelectionOrderPanel placement="dialog" />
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

function getGameNames(listName: string) {
  return within(screen.getByRole("list", { name: listName }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

describe("GameSelectionOrderPanel", () => {
  describe("初期順で全パズルを表示している場合", () => {
    beforeEach(() => {
      renderPanel();
    });

    test("全パズルを並べ、非表示の一覧を出さないこと", () => {
      const shown = getGameNames("表示するパズル");
      const hiddenList = screen.queryByRole("list", {
        name: "非表示のパズル",
      });

      expect(shown).toEqual(["ウォーターソート", "ナンプレ"]);
      expect(hiddenList).toBeNull();
    });

    test("非表示にすると、非表示の一覧へ移して保存し、最後の1件を非表示にできなくすること", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "ナンプレを非表示にする" }),
      );
      const shown = getGameNames("表示するパズル");
      const hidden = getGameNames("非表示のパズル");
      const lastHideButton = screen.getByRole("button", {
        name: "ウォーターソートを非表示にする",
      });

      expect(shown).toEqual(["ウォーターソート"]);
      expect(hidden).toEqual(["ナンプレ"]);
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

    test("表示にすると、並び替えた位置へ戻すこと", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "ナンプレを表示にする" }),
      );
      const shown = getGameNames("表示するパズル");

      expect(shown).toEqual(["ナンプレ", "ウォーターソート"]);
      expect(gameSelectionOrderSetting.getHiddenSnapshot()).toEqual([]);
    });

    test("初期順に戻すと、保存した並びを消すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "初期順に戻す" }));

      const order = gameSelectionOrderSetting.getSnapshot();

      expect(order).toEqual([]);
    });
  });
});
