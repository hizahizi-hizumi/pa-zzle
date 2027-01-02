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
import {
  homeScreenGuide,
  _private as homeScreenGuidePrivate,
} from "@/features/settings/home-screen-guide";
import { SettingsMenu } from "@/features/settings/SettingsMenu";
import type { SettingsPlacement } from "@/features/settings/settings-panel";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { DEFAULT_VOLUME } from "@/lib/audio/stored-volume-setting";

function renderMenu(placement: SettingsPlacement = "dialog") {
  render(
    <GameCatalogProvider
      games={[
        { id: "water-sort", name: "ウォーターソート" },
        { id: "nanpure", name: "ナンプレ" },
      ]}
    >
      <SettingsMenu placement={placement} onOpenPanel={vi.fn()} />
    </GameCatalogProvider>,
  );
}

afterEach(() => {
  cleanup();
  backgroundMusicVolumeSetting.commitVolume(DEFAULT_VOLUME);
  window.localStorage.clear();
  randomSettingsPrivate.reset();
  gameOrderPrivate.resetCache();
  homeScreenGuidePrivate.resetCache();
  vi.restoreAllMocks();
});

describe("SettingsMenu", () => {
  describe("設定を変えていない場合", () => {
    beforeEach(() => {
      renderMenu();
    });

    test("並び順・ランダム出題・サウンドを現在値とともに並べ、最後にこのアプリについてを並べること", () => {
      const navigation = screen.getByRole("navigation", { name: "設定項目" });
      const items = within(navigation).getAllByRole("button");
      const contents = items.map((item) => item.textContent);

      expect(contents).toEqual([
        "パズルの並び順初期順",
        "ランダム出題出題対象 6/6",
        "サウンド効果音 5 · BGM 5",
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

  describe("スマートフォンのブラウザで開いている場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
    });

    describe("ホーム画面に追加する手順をまだ開いていない場合", () => {
      beforeEach(() => {
        renderMenu("wall");
      });

      test("手順の項目に未読の印を付けること", () => {
        const item = screen.getByRole("button", { name: /^ホーム画面に追加/ });
        const dot = within(item).queryByRole("img", { name: "未読" });

        expect(dot).toBeTruthy();
      });
    });

    describe("ホーム画面に追加する手順を開いたことがある場合", () => {
      beforeEach(() => {
        homeScreenGuide.markSeen();
        renderMenu("wall");
      });

      test("手順の項目を、未読の印を付けずに残すこと", () => {
        const item = screen.getByRole("button", { name: "ホーム画面に追加" });

        expect(item).toBeTruthy();
      });
    });

    describe("解いている間に設定を開いた場合", () => {
      beforeEach(() => {
        renderMenu("dialog");
      });

      test("手順の項目に未読の印を付けないこと", () => {
        const item = screen.getByRole("button", { name: "ホーム画面に追加" });

        expect(item).toBeTruthy();
      });
    });
  });
});
