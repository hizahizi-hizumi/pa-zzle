import { cleanup, render, screen, within } from "@testing-library/react";

import {
  randomProblemSettings,
  _private as randomSettingsPrivate,
} from "@/features/random-play/random-problem-settings";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import {
  _private as gameOrderPrivate,
  gameSelectionOrderSetting,
} from "@/features/settings/game-selection-order-setting";
import { SettingsMenu } from "@/features/settings/SettingsMenu";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { DEFAULT_VOLUME } from "@/lib/audio/stored-volume-setting";

function renderMenu() {
  render(
    <GameCatalogProvider
      games={[
        { id: "water-sort", name: "ウォーターソート" },
        { id: "nanpure", name: "ナンプレ" },
      ]}
    >
      <SettingsMenu placement="dialog" onOpenPanel={vi.fn()} />
    </GameCatalogProvider>,
  );
}

afterEach(() => {
  cleanup();
  backgroundMusicVolumeSetting.commitVolume(DEFAULT_VOLUME);
  window.localStorage.clear();
  randomSettingsPrivate.reset();
  gameOrderPrivate.resetCache();
});

describe("SettingsMenu", () => {
  describe("設定を変えていない場合", () => {
    beforeEach(() => {
      renderMenu();
    });

    test("並び順・ランダム出題・サウンドを現在値とともに並べ、最後に使い方とこのアプリについてを並べること", () => {
      const navigation = screen.getByRole("navigation", { name: "設定項目" });
      const items = within(navigation).getAllByRole("button");
      const contents = items.map((item) => item.textContent);

      expect(contents).toEqual([
        "パズルの並び順初期順",
        "ランダム出題出題対象 6/6",
        "サウンド効果音 5 · BGM 5",
        "アプリの使い方",
        "このアプリについて",
      ]);
    });
  });

  describe("並び順を変えている場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setOrder(["nanpure", "water-sort"]);
      renderMenu();
    });

    test("並び替えたことを要約に示すこと", () => {
      const summary = screen.getByText("並び替え済み");

      expect(summary).toBeTruthy();
    });
  });

  describe("パズルを非表示にしている場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setGameHidden("nanpure", true, [
        "water-sort",
        "nanpure",
      ]);
      renderMenu();
    });

    test("非表示数を要約に示すこと", () => {
      const summary = screen.getByText("初期順 · 非表示 1件");

      expect(summary).toBeTruthy();
    });
  });

  describe("ランダム出題の条件を変えている場合", () => {
    beforeEach(() => {
      randomProblemSettings.setGlobal([
        "untouched",
        "attempted",
        "clear",
        "good",
        "great",
      ]);
      renderMenu();
    });

    test("出題対象の数を要約に示すこと", () => {
      const summary = screen.getByText("出題対象 5/6");

      expect(summary).toBeTruthy();
    });
  });

  describe("BGM を消音している場合", () => {
    beforeEach(() => {
      backgroundMusicVolumeSetting.commitVolume(0);
      renderMenu();
    });

    test("BGM がオフであることを要約に示すこと", () => {
      const summary = screen.getByText("効果音 5 · BGM オフ");

      expect(summary).toBeTruthy();
    });
  });
});
