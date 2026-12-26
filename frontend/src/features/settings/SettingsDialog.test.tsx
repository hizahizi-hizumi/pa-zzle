import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { _private as appDecisionSound } from "@/components/app-decision-sound";
import {
  randomProblemSettings,
  _private as randomSettingsPrivate,
} from "@/features/random-play/random-problem-settings";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import {
  _private as gameOrderPrivate,
  gameSelectionOrderSetting,
} from "@/features/settings/game-selection-order-setting";
import { SettingsDialog } from "@/features/settings/SettingsDialog";
import { RandomProblemSettingsPanel } from "@/features/settings/SettingsDialog/RandomProblemSettingsPanel";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { playSound } from "@/lib/audio/sound-effects";
import { soundEffectsVolumeSetting } from "@/lib/audio/sound-effects-setting";
import { DEFAULT_VOLUME } from "@/lib/audio/stored-volume-setting";

vi.mock(
  "@/features/settings/SettingsDialog/RandomProblemSettingsPanel",
  async (importOriginal) => {
    const { RandomProblemSettingsPanel } =
      await importOriginal<
        typeof import("@/features/settings/SettingsDialog/RandomProblemSettingsPanel")
      >();
    return { RandomProblemSettingsPanel: vi.fn(RandomProblemSettingsPanel) };
  },
);

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
}));

function getVolumeRow(name: string): HTMLElement {
  return screen.getByRole("group", { name });
}

function readStored(storageKey: string): unknown {
  const stored = window.localStorage.getItem(storageKey);
  return stored === null ? null : JSON.parse(stored);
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
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  soundEffectsVolumeSetting.commitVolume(DEFAULT_VOLUME);
  backgroundMusicVolumeSetting.commitVolume(DEFAULT_VOLUME);
  window.localStorage.clear();
  randomSettingsPrivate.reset();
  gameOrderPrivate.resetCache();
});

describe("SettingsDialog", () => {
  describe("開いている場合", () => {
    let onOpenChange: (open: boolean) => void;

    beforeEach(() => {
      onOpenChange = vi.fn();
      render(<SettingsDialog open onOpenChange={onOpenChange} />);
      fireEvent.click(screen.getByRole("button", { name: /サウンド/ }));
    });

    test("効果音と BGM の音量を、はじめの音量で示すこと", () => {
      const dialog = screen.getByRole("dialog", { name: "サウンド" });

      const volumes = ["効果音", "BGM"].map((name) => {
        const row = within(dialog).getByRole("group", { name });
        return {
          text: within(row).getByText("5").textContent,
          slider: within(row).getByRole("slider").getAttribute("aria-valuenow"),
        };
      });

      expect(volumes).toEqual([
        { text: "5", slider: "5" },
        { text: "5", slider: "5" },
      ]);
    });

    test("効果音の音量を下げると保存し、選んだ音量で確かめの音を鳴らすこと", () => {
      const slider = within(getVolumeRow("効果音")).getByRole("slider");

      fireEvent.keyDown(slider, { key: "ArrowLeft" });

      expect(soundEffectsVolumeSetting.getVolume()).toBe(4);
      expect(readStored("pa-zzle.sound-effects-volume.v1")).toEqual({
        volume: 4,
        unmutedVolume: 4,
      });
      expect(backgroundMusicVolumeSetting.getVolume()).toBe(5);
      expect(playSound).toHaveBeenCalledExactlyOnceWith(
        appDecisionSound.playStartSound,
      );
    });

    test("BGM の音量を上げると保存し、音を鳴らさないこと", () => {
      const slider = within(getVolumeRow("BGM")).getByRole("slider");

      fireEvent.keyDown(slider, { key: "ArrowRight" });

      expect(backgroundMusicVolumeSetting.getVolume()).toBe(6);
      expect(readStored("pa-zzle.background-music-volume.v1")).toEqual({
        volume: 6,
        unmutedVolume: 6,
      });
      expect(soundEffectsVolumeSetting.getVolume()).toBe(5);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("消音のボタンで音量を 0 にし、音を鳴らさないこと", () => {
      const row = getVolumeRow("効果音");

      fireEvent.click(
        within(row).getByRole("button", { name: "効果音を消音" }),
      );

      expect(within(row).getByText("0")).toBeTruthy();
      expect(
        within(row)
          .getByRole("button", { name: "効果音を消音" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(soundEffectsVolumeSetting.getVolume()).toBe(0);
      expect(playSound).not.toHaveBeenCalled();
    });

    describe("BGM を消音している場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByRole("button", { name: "BGMを消音" }));
      });

      test("もう一度押すと、消音する前の音量に戻すこと", () => {
        fireEvent.click(screen.getByRole("button", { name: "BGMを消音" }));

        expect(within(getVolumeRow("BGM")).getByText("5")).toBeTruthy();
        expect(backgroundMusicVolumeSetting.getVolume()).toBe(5);
      });
    });

    test("閉じるボタンで閉じる操作を知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    });
  });

  describe("開くボタンを渡して閉じている場合", () => {
    let onOpenChange: (open: boolean) => void;

    beforeEach(() => {
      onOpenChange = vi.fn();
      render(
        <SettingsDialog
          open={false}
          onOpenChange={onOpenChange}
          trigger={<button type="button">設定を開く</button>}
        />,
      );
    });

    test("開くボタンで開く操作を知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "設定を開く" }));

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    });
  });
});

describe("ランダム出題の設定", () => {
  test("パズルを指定せず開くと適用先が全パズルになること", () => {
    render(<SettingsDialog open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /ランダム出題/ }));
    const scope = screen.getByLabelText("適用先") as HTMLSelectElement;

    expect(scope.value).toBe("global");
    expect(screen.getByText("全パズル")).toBeTruthy();
    expect(screen.getByText("クリア済み")).toBeTruthy();
  });

  describe("ゲームを指定して開いた場合", () => {
    beforeEach(() => {
      render(
        <GameCatalogProvider games={[{ id: "nanpure", name: "ナンプレ" }]}>
          <SettingsDialog open onOpenChange={vi.fn()} initialGameId="nanpure" />
        </GameCatalogProvider>,
      );
    });

    test("ランダム出題を開くと、ランダム出題の設定にゲームの ID を適用先の初めの値として渡すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /ランダム出題/ }));

      const [props] =
        vi.mocked(RandomProblemSettingsPanel).mock.calls.at(-1) ?? [];

      expect(props?.initialGameId).toBe("nanpure");
    });
  });
});

describe("パズルの並び順の設定", () => {
  beforeEach(() => {
    render(
      <GameCatalogProvider
        games={[
          { id: "water-sort", name: "ウォーターソート" },
          { id: "nanpure", name: "ナンプレ" },
        ]}
      >
        <SettingsDialog open onOpenChange={vi.fn()} />
      </GameCatalogProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /パズルの並び順/ }));
  });

  test("並び順の一覧を出すこと", () => {
    const list = screen.getByRole("list", { name: "パズルの並び順" });

    expect(list).toBeTruthy();
  });

  test("設定に戻るを押すと、設定一覧へ戻ること", () => {
    fireEvent.click(screen.getByRole("button", { name: "設定に戻る" }));

    const dialog = screen.getByRole("dialog", { name: "設定" });

    expect(dialog).toBeTruthy();
  });
});

describe("設定一覧", () => {
  const games = [
    { id: "water-sort", name: "ウォーターソート" },
    { id: "nanpure", name: "ナンプレ" },
  ];

  function renderDialog() {
    render(
      <GameCatalogProvider games={games}>
        <SettingsDialog open onOpenChange={vi.fn()} />
      </GameCatalogProvider>,
    );
  }

  describe("設定を変えていない場合", () => {
    beforeEach(() => {
      renderDialog();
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
      expect(screen.queryByRole("slider")).toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
    });
  });

  describe("このアプリについてを選んだ場合", () => {
    beforeEach(() => {
      window.localStorage.setItem(
        "pa-zzle.record-sync.v1",
        JSON.stringify({
          ownerUserId: "user-1",
          epoch: "1",
          cursor: { records: 0, attempts: 0 },
          isCaughtUp: true,
          fullySentAt: 0,
          fullSendProgress: null,
        }),
      );
      renderDialog();
      fireEvent.click(
        screen.getByRole("button", { name: "このアプリについて" }),
      );
    });

    test("設定のダイアログの中に、このアプリの情報と記録ID を出すこと", () => {
      const dialog = screen.getByRole("dialog", { name: "このアプリについて" });

      expect(within(dialog).getByText("プライバシーポリシー")).toBeTruthy();
      expect(within(dialog).getByText("user-1")).toBeTruthy();
    });

    describe("第三者の著作権表示を開いた場合", () => {
      beforeEach(() => {
        vi.stubGlobal(
          "fetch",
          vi.fn(async () => new Response("MIT License")),
        );
        fireEvent.click(
          screen.getByRole("button", { name: "第三者の著作権表示" }),
        );
      });

      test("設定のダイアログの中に、著作権表示の本文を出すこと", async () => {
        const dialog = screen.getByRole("dialog", {
          name: "第三者の著作権表示",
        });
        const text = await within(dialog).findByText("MIT License");

        expect(text).toBeTruthy();
      });

      test("戻るを押すと、このアプリについてへ戻ること", () => {
        fireEvent.click(
          screen.getByRole("button", { name: "このアプリについてに戻る" }),
        );

        const dialog = screen.getByRole("dialog", {
          name: "このアプリについて",
        });

        expect(dialog).toBeTruthy();
      });
    });
  });

  describe("並び順を変えている場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setOrder(["nanpure", "water-sort"]);
      renderDialog();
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
      renderDialog();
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
      renderDialog();
    });

    test("出題対象の数を要約に示すこと", () => {
      const summary = screen.getByText("出題対象 5/6");

      expect(summary).toBeTruthy();
    });
  });

  describe("BGM を消音している場合", () => {
    beforeEach(() => {
      backgroundMusicVolumeSetting.commitVolume(0);
      renderDialog();
    });

    test("BGM がオフであることを要約に示すこと", () => {
      const summary = screen.getByText("効果音 5 · BGM オフ");

      expect(summary).toBeTruthy();
    });
  });
});
