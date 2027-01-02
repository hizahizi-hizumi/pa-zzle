import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { createPipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import { createUnlockedPipePuzzleState } from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { PipePuzzlePlay } from "@/games/pipe-puzzle/ui/PipePuzzlePlay";
import type { GameProgress } from "@/games/play";

const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const solvedTurns = parsePipePuzzleGrid(["┌┬╴", "╵└╴"]).turns;
// 基準時間は 15 + 50×1.2 + 5×4 = 95秒。
const result = createPipePuzzleResult(
  { elapsedMs: 114_000, turnCount: 62, restartCount: 1 },
  { requiredTurnCount: 50, trialPipeCount: 5 },
);

afterEach(cleanup);

describe("PipePuzzlePlay", () => {
  const callbacks = {
    onChangeInputMode: vi.fn(),
    onPressCell: vi.fn(),
    onToggleLock: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function renderPlay(progress: GameProgress) {
    const playing = progress === "playing";
    render(
      <PipePuzzlePlay
        difficulty="3"
        progress={progress}
        board={board}
        boardState={createUnlockedPipePuzzleState(
          playing ? turns : solvedTurns,
        )}
        operation={null}
        inputMode="turn"
        elapsedMs={65_000}
        canRestart
        result={playing ? null : result}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
      { wrapper: MemoryRouter },
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("ゲーム名と経過時間だけを見出しに出すこと", () => {
      const summary = screen.getByRole("heading", {
        name: "パイプパズル",
      }).parentElement;

      expect(summary?.textContent).toBe("パイプパズル時間01:05");
    });

    test("押したマスを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行1列 / }));

      expect(callbacks.onPressCell).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("今は回す側だと示し、固定を押すと切り替えを知らせること", () => {
      const turn = screen.getByRole("button", { name: "回す" });
      const pressed = turn.getAttribute("aria-pressed");
      fireEvent.click(screen.getByRole("button", { name: "固定" }));

      expect(pressed).toBe("true");
      expect(callbacks.onChangeInputMode).toHaveBeenCalledExactlyOnceWith(
        "lock",
      );
    });

    test("待ったを置かないこと", () => {
      const undo = screen.queryByRole("button", { name: "待った" });

      expect(undo).toBeNull();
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
      "メニューの %s で対応する操作を知らせること",
      (itemName, callbackName) => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
        fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing");
    });

    test("水の届いた盤を見せたまま、マスと切り替えを押せなくし、結果をまだ出さないこと", () => {
      const cells = within(
        screen.getByRole("group", { name: "パイプパズル盤面" }),
      ).getAllByRole<HTMLButtonElement>("button");
      const lock = screen.getByRole<HTMLButtonElement>("button", {
        name: "固定",
      });
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });

      expect(cells.every((cell) => cell.disabled)).toBe(true);
      expect(lock.disabled).toBe(true);
      expect(resultHeading).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    beforeEach(() => {
      renderPlay("result");
    });

    test("スコアと、時間と、基準時間を表示すること", () => {
      const score = screen.getByText("90点（100点満点）");
      const elapsedTime = screen.getByText("01:54");

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
    });

    test("採点内訳に、点に入る速さだけを出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const dialog = within(screen.getByRole("dialog"));
      const speed = dialog.getByText("90 / 100");
      const restartCount = dialog.queryByText("1回");

      expect(speed).toBeTruthy();
      expect(restartCount).toBeNull();
    });
  });
});
