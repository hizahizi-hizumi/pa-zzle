import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type { NumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import {
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { NumberSnakePlay } from "@/games/number-snake/ui/NumberSnakePlay";
import type { GameProgress } from "@/games/play";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const board = parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]);
const numbers = parseNumberSnakeNumbers(["1 . 4", ". 2 .", "9 . ."]);

const result: NumberSnakeResult = {
  elapsedMs: 60_000,
  correctionCount: 2,
  undoCount: 3,
  restartCount: 1,
  inputCount: 14,
  workload: {
    hiddenNumberCount: 10,
    cellReadingCount: 0,
    immediateContradictionCount: 0,
    lookaheadCount: 0,
    heldNumberCount: 0,
  },
  speedRule: { fullScoreMs: 40_000, zeroScoreMs: 80_000 },
  timeDeltaMs: 20_000,
  score: { total: 55, breakdown: { speed: 35, accuracy: 20 } },
};

afterEach(cleanup);

describe("NumberSnakePlay", () => {
  const callbacks = {
    onPressCell: vi.fn(),
    onBeginTrace: vi.fn(),
    onExtendTrace: vi.fn(),
    onEndTrace: vi.fn(),
    onSelectNumber: vi.fn(),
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
    playResult: NumberSnakeResult | null = null,
  ) {
    render(
      <NumberSnakePlay
        difficulty="1"
        board={board}
        numbers={numbers}
        selectedNumber={3}
        correctionCount={2}
        traceBlockedByNumber={null}
        operation={null}
        progress={progress}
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

    test("表示名と、採点に入る置き直しと経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "ナンバースネーク" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("置き直し")).toBeTruthy();
      expect(within(header).getByText("2")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("盤面のマスを押すと知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行2列/ }));

      expect(callbacks.onPressCell).toHaveBeenCalledWith(1);
    });

    test("並んだ数字を押すと知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "6" }));

      expect(callbacks.onSelectNumber).toHaveBeenCalledWith(6);
    });

    test("待ったボタンで待ったを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("メニューの盤面を戻すを知らせること", () => {
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
      fireEvent.click(screen.getByRole("menuitem", { name: "盤面を戻す" }));

      expect(callbacks.onRestart).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面のマスを押しても知らせないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行2列/ }));

      expect(callbacks.onPressCell).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("置き直しを主な成績に示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions).toContain("2回");
    });

    test("採点内訳に、点に入らない待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining(["待った 3回", "盤面を戻す 1回"]),
      );
    });
  });
});
