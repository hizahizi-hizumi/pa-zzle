import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { _private as homeScreenGuidePrivate } from "@/features/settings/home-screen-guide";
import { RandomProblemSettingsPanel } from "@/features/settings/RandomProblemSettingsPanel";
import { SettingsDialog } from "@/features/settings/SettingsDialog";

vi.mock(
  "@/features/settings/RandomProblemSettingsPanel",
  async (importOriginal) => {
    const { RandomProblemSettingsPanel } =
      await importOriginal<
        typeof import("@/features/settings/RandomProblemSettingsPanel")
      >();
    return { RandomProblemSettingsPanel: vi.fn(RandomProblemSettingsPanel) };
  },
);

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
});

describe("SettingsDialog", () => {
  describe("開いている場合", () => {
    let onOpenChange: (open: boolean) => void;

    beforeEach(() => {
      onOpenChange = vi.fn();
      render(<SettingsDialog open onOpenChange={onOpenChange} />);
    });

    test("サウンドを選ぶと、同じダイアログの中に効果音と BGM の音量を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /サウンド/ }));
      const dialog = screen.getByRole("dialog", { name: "サウンド" });

      expect(within(dialog).getAllByRole("slider")).toHaveLength(2);
    });

    test("閉じるボタンで閉じる操作を知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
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
            <SettingsDialog
              open
              onOpenChange={vi.fn()}
              initialGameId="nanpure"
            />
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
      const list = screen.getByRole("list", { name: "表示するパズル" });

      expect(list).toBeTruthy();
    });

    test("設定に戻るを押すと、設定一覧へ戻ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "設定に戻る" }));

      const dialog = screen.getByRole("dialog", { name: "設定" });

      expect(dialog).toBeTruthy();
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
      render(<SettingsDialog open onOpenChange={vi.fn()} />);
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

  describe("スマートフォンのブラウザで開いている場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      render(<SettingsDialog open onOpenChange={vi.fn()} />);
    });

    afterEach(() => {
      vi.restoreAllMocks();
      homeScreenGuidePrivate.resetCache();
    });

    test("ホーム画面に追加を選ぶと、同じダイアログの中に手順を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ホーム画面に追加" }));
      const dialog = screen.getByRole("dialog", { name: "ホーム画面に追加" });
      const steps = within(dialog).getAllByRole("listitem");

      expect(steps).toHaveLength(3);
    });
  });
});
