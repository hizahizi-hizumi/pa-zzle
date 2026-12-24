import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import type { GameProgress } from "@/games/play";
import {
  createSkyscrapersResult,
  type SkyscrapersResult,
} from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  createEmptySkyscrapersCity,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import { SkyscrapersPlay } from "@/games/skyscrapers/ui/SkyscrapersPlay";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const city = createSkyscrapersCityView(
  parseSkyscrapersBoard("103002000000"),
  createEmptySkyscrapersCity(3),
);

const result = createSkyscrapersResult(
  { elapsedMs: 120_000, retractionCount: 3, undoCount: 2, restartCount: 1 },
  {
    buildingCount: 16,
    lightStallCount: 3,
    heavyStallCount: 0,
    crossCheckCount: 0,
  },
);

afterEach(cleanup);

describe("SkyscrapersPlay", () => {
  const callbacks = {
    onSelectCell: vi.fn(),
    onViewFrom: vi.fn(),
    onInputHeight: vi.fn(),
    onClearLot: vi.fn(),
    onToggleMemoInput: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function renderPlay(
    progress: GameProgress,
    playResult: SkyscrapersResult | null = null,
  ) {
    render(
      <SkyscrapersPlay
        difficulty="1"
        city={city}
        selectedCellIndex={4}
        inputMode="building"
        canInputHeight={progress === "playing"}
        progress={progress}
        retractionCount={3}
        operation={null}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と、採点に入る建て直しと経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", {
        name: "ビルディングパズル",
      }).parentElement as HTMLElement;

      expect(within(header).getByText("建て直し")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    const buttonCases = [
      ["1行1列 空き地", "onSelectCell"],
      ["1行目の左から見える数 1", "onViewFrom"],
      ["高さ3", "onInputHeight"],
      ["メモ", "onToggleMemoInput"],
      ["待った", "onUndo"],
      ["問題選択へ戻る", "onOpenGameHome"],
    ] as const;

    test.each(buttonCases)(
      "%s のボタンで対応する操作を通知すること",
      (name, callbackName) => {
        fireEvent.click(screen.getByRole("button", { name }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );

    const keyCases = [
      ["ArrowRight", "onSelectCell", [5]],
      ["2", "onInputHeight", [2]],
      ["Delete", "onClearLot", []],
      ["m", "onToggleMemoInput", []],
    ] as const;

    test.each(keyCases)(
      "どこにもフォーカスが無いときの %s のキーで、対応する操作を通知すること",
      (key, callbackName, expected) => {
        fireEvent.keyDown(document.body, { key });

        expect(callbacks[callbackName]).toHaveBeenCalledWith(...expected);
      },
    );

    test("押し続けた数字のキーでは、続けて建てないこと", () => {
      fireEvent.keyDown(document.body, { key: "2", repeat: true });

      expect(callbacks.onInputHeight).not.toHaveBeenCalled();
    });

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
      });

      const menuCases = [
        ["盤面を戻す", "onRestart"],
        ["リセット", "onReplay"],
        ["別の問題", "onStartNewProblem"],
        ["遊び方", "onOpenHowToPlay"],
      ] as const;

      test.each(menuCases)(
        "%s で対応する操作を通知すること",
        (name, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );

      test("メニューの中のキーを盤面の操作にしないこと", () => {
        fireEvent.keyDown(screen.getByRole("menu"), { key: "2" });

        expect(callbacks.onInputHeight).not.toHaveBeenCalled();
      });
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面のマスを押しても通知しないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "1行1列 空き地" }));

      expect(callbacks.onSelectCell).not.toHaveBeenCalled();
    });

    test("キーを通知しないこと", () => {
      fireEvent.keyDown(document.body, { key: "2" });

      expect(callbacks.onInputHeight).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("結果画面で建て直しを主な成績に示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions).toContain("3回");
    });

    test("採点内訳に、減点の元になる建て直しと、待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining([
          "建て直し 3回",
          "待った 2回",
          "盤面を戻す 1回",
        ]),
      );
    });
  });
});
