import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type { LightUpResult } from "@/games/light-up/play/use-light-up-play";
import type { LightUpInputMode } from "@/games/light-up/puzzle/transitions";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { LightUpPlay } from "@/games/light-up/ui/LightUpPlay";
import type { GameProgress } from "@/games/play";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const whiteCell: LightUpCellView = {
  square: { kind: "white" },
  placement: null,
  lit: false,
  conflicting: false,
  clueState: null,
};
const cells: LightUpCellView[] = [
  whiteCell,
  { ...whiteCell, square: { kind: "black", clue: 1 }, clueState: "short" },
  whiteCell,
  whiteCell,
];

/** 基準時間 01:21（10秒 + 床28 × 2秒 + 探し直す5回 × 3秒）の問題を 02:00 で、外したカメラ1台・待った1回・盤面を戻す1回で解いた結果。 */
const result: LightUpResult = {
  elapsedMs: 120_000,
  removedBulbCount: 1,
  restartCount: 1,
  undoCount: 1,
  inputCount: 14,
  workload: {
    whiteCellCount: 28,
    basicRoundCount: 5,
    singleLookaheadStallCount: 0,
    chainStallCount: 0,
  },
  speedRule: { fullScoreMs: 81_000, zeroScoreMs: 162_000 },
  timeDeltaMs: 39_000,
  score: { total: 76, breakdown: { accuracy: 55, speed: 21 } },
};

afterEach(() => {
  cleanup();
});

function isBoardCompleted(): boolean {
  return screen
    .getByRole("group", { name: "美術館盤面" })
    .hasAttribute("data-completed");
}

describe("LightUpPlay", () => {
  const callbacks = {
    onToggleMarkInput: vi.fn(),
    onPressCell: vi.fn(),
    onPlaceCell: vi.fn(),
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
    {
      playResult = null,
      inputMode = "bulb",
    }: {
      playResult?: LightUpResult | null;
      inputMode?: LightUpInputMode;
    } = {},
  ) {
    render(
      <LightUpPlay
        difficulty="1"
        size={2}
        cells={cells}
        progress={progress}
        removedBulbCount={3}
        operation={null}
        inputMode={inputMode}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
    );
  }

  function openMenu() {
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "その他の操作" }),
      { button: 0, ctrlKey: false },
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と、採点に入る外したカメラと経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "美術館" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("外したカメラ")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
      expect(within(header).queryByText("待った")).toBeNull();
    });

    test("盤面を完成した姿にしないこと", () => {
      const completed = isBoardCompleted();

      expect(completed).toBe(false);
    });

    test("盤面の床のタップを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));

      expect(callbacks.onPressCell).toHaveBeenCalledWith(0, "primary");
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("置かない印を付ける切り替えをオフで見せ、押すと切り替えを通知すること", () => {
      const toggle = screen.getByRole("button", { name: "置かない印を付ける" });
      fireEvent.click(toggle);

      expect(toggle.getAttribute("aria-pressed")).toBe("false");
      expect(callbacks.onToggleMarkInput).toHaveBeenCalledOnce();
    });

    test("戻るボタンでゲームのホームへの移動を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(callbacks.onOpenGameHome).toHaveBeenCalledOnce();
      expect(callbacks.onBackToAppHome).not.toHaveBeenCalled();
    });

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        openMenu();
      });

      const menuCases = [
        ["盤面を戻す", "onRestart"],
        ["リセット", "onReplay"],
        ["別の問題", "onStartNewProblem"],
        ["問題選択", "onOpenGameHome"],
        ["パズル選択", "onBackToAppHome"],
        ["遊び方", "onOpenHowToPlay"],
      ] as const;

      test.each(menuCases)(
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );
    });
  });

  describe("置かない印を付ける切り替えがオンの場合", () => {
    beforeEach(() => {
      renderPlay("playing", { inputMode: "mark" });
    });

    test("オンの姿で見せること", () => {
      const toggle = screen.getByRole("button", { name: "置かない印を付ける" });

      expect(toggle.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", { playResult: result });
    });

    test("置かない印を付ける切り替えを押せなくすること", () => {
      const toggle = screen.getByRole<HTMLButtonElement>("button", {
        name: "置かない印を付ける",
      });

      expect(toggle.disabled).toBe(true);
    });

    test("盤面を完成した姿にすること", () => {
      const completed = isBoardCompleted();

      expect(completed).toBe(true);
    });

    test("盤面のタップを通知しないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));

      expect(callbacks.onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", { playResult: result });
    });

    test("結果画面で外したカメラを主な成績に示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions.slice(2)).toEqual(["1台"]);
    });

    test("採点内訳に、点に入らない待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining(["待った 1回", "盤面を戻す 1回"]),
      );
    });
  });
});
