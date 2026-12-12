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

/** 基準時間 01:34（10秒 + 28 × 3秒）の問題を 02:00 で、外した電球1個・待った1回で解いた結果。 */
const result: LightUpResult = {
  elapsedMs: 120_000,
  removedBulbCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
  workload: { whiteCellCount: 28 },
  speedRule: { fullScoreMs: 94_000, zeroScoreMs: 188_000 },
  timeDeltaMs: 26_000,
  score: { total: 82, breakdown: { accuracy: 53, speed: 29 } },
};

afterEach(() => {
  cleanup();
});

describe("LightUpPlay", () => {
  const callbacks = {
    onCycleCell: vi.fn(),
    onPlaceCell: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
  };

  function renderPlay(
    progress: GameProgress,
    playResult: LightUpResult | null = null,
  ) {
    render(
      <LightUpPlay
        difficulty="1"
        size={2}
        cells={cells}
        progress={progress}
        removedBulbCount={3}
        undoCount={4}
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

    test("表示名と外した電球・経過時間・待ったの回数を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "美術館" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("外した電球")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
      expect(within(header).getByText("待った")).toBeTruthy();
      expect(within(header).getByText("4")).toBeTruthy();
    });

    test("遊び方を自動では開かないこと", () => {
      const dialog = screen.queryByRole("dialog", { name: "美術館の遊び方" });

      expect(dialog).toBeNull();
    });

    test("盤面の白いマスのタップを巡回として通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));

      expect(callbacks.onCycleCell).toHaveBeenCalledWith(0, "forward");
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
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
      ] as const;

      test.each(menuCases)(
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );

      test("遊び方を選ぶと遊び方を開くこと", () => {
        fireEvent.click(screen.getByRole("menuitem", { name: "遊び方" }));

        const dialog = screen.getByRole("dialog", { name: "美術館の遊び方" });

        expect(dialog).toBeTruthy();
      });
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面のタップを通知しないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));

      expect(callbacks.onCycleCell).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("結果画面で外した電球と待ったの回数を示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions.slice(2)).toEqual(["1個", "1回"]);
    });
  });
});
