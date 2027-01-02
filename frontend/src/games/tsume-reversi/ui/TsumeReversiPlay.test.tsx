import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import type { GameProgress } from "@/games/play";
import { createTsumeReversiResult } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/session/operation";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";
import { TsumeReversiPlay } from "@/games/tsume-reversi/ui/TsumeReversiPlay";

const board = parseTsumeReversiBoard(
  "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
);
const clearedBoard = parseTsumeReversiBoard(
  "BBBBBB/BBBBB./BBBBBB/BBBBBB/BBBBBB/.BBB.B",
);
const result = createTsumeReversiResult(
  { elapsedMs: 80_000, wrongMoveCount: 2, undoCount: 1, restartCount: 0 },
  { blackTurnCount: 5, whiteReplyCount: 1, readMoveCount: 9 },
);

afterEach(cleanup);

describe("TsumeReversiPlay", () => {
  const callbacks = {
    onPlaceStone: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function createPlay(
    progress: GameProgress,
    phase: TsumeReversiSessionPhase = progress === "playing"
      ? "black"
      : "cleared",
    passedSide: TsumeReversiSide | null = null,
    operation: TsumeReversiOperation | null = null,
  ) {
    const playing = progress === "playing";
    return (
      <TsumeReversiPlay
        difficulty="3"
        progress={progress}
        board={playing ? board : clearedBoard}
        phase={phase}
        passedSide={passedSide}
        lastPlacedCellIndex={playing ? null : 23}
        elapsedMs={65_000}
        canUndo={playing}
        canRestart={playing}
        operation={operation}
        result={playing ? null : result}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />
    );
  }

  function renderPlay(...args: Parameters<typeof createPlay>) {
    return render(createPlay(...args), { wrapper: MemoryRouter });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("ゲーム名と経過時間だけを見出しに出し、はずれの手の数を出さないこと", () => {
      const summary = screen.getByRole("heading", {
        name: "詰めリバーシ",
      }).parentElement;

      expect(summary?.textContent).toBe("詰めリバーシ時間01:05");
    });

    test("押したマスを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "6行3列 空き" }));

      expect(callbacks.onPlaceStone).toHaveBeenCalledExactlyOnceWith(32);
    });

    test("盤の下の待ったで、戻す操作を知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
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

  describe("白が残って、どちらも打てなくなった場合", () => {
    beforeEach(() => {
      renderPlay("playing", "stuck");
    });

    test("残った白を囲み、文は読み上げだけにし、待ったを押せるままにすること", () => {
      const status = screen.getByRole("status");
      const undo = screen.getByRole<HTMLButtonElement>("button", {
        name: "待った",
      });

      const surrounded = document.querySelectorAll("[data-remaining-stone]");

      expect(status.textContent).toBe("黒も白も置けません");
      expect(status.className).toContain("sr-only");
      expect(surrounded).toHaveLength(4);
      expect(undo.disabled).toBe(false);
    });
  });

  describe("最後の手で、どちらも打てなくなった場合", () => {
    const placement = {
      side: "white",
      cellIndex: 32,
      flipped: createTsumeReversiCellSet([26]),
    } as const;
    const flipsMs = getTsumeReversiFlipsDurationMs(placement);

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const { rerender } = renderPlay("playing", "white");
      rerender(
        createPlay("playing", "stuck", null, {
          id: 1,
          type: "placed",
          placement,
        }),
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("石が裏返り終えるまで次に打つ石を残し、残った白を囲むのと同時に消すこと", () => {
      function readShown() {
        return {
          turnSide: document
            .querySelector("[data-turn-side]")
            ?.getAttribute("data-turn-side"),
          remaining: document.querySelectorAll("[data-remaining-stone]").length,
        };
      }
      const flipping = readShown();
      act(() => vi.advanceTimersByTime(flipsMs));
      const settled = readShown();

      expect(flipping).toEqual({ turnSide: "white", remaining: 0 });
      expect(settled).toEqual({ turnSide: undefined, remaining: 4 });
    });

    test("残った白を囲むまでは、盤を押しても受けないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "6行3列 空き" }));

      const pressCount = callbacks.onPlaceStone.mock.calls.length;

      expect(pressCount).toBe(0);
    });

    test("残った白を囲んだ後は、盤を押すと受けること", () => {
      act(() => vi.advanceTimersByTime(flipsMs));
      fireEvent.click(screen.getByRole("button", { name: "6行3列 空き" }));

      const pressCount = callbacks.onPlaceStone.mock.calls.length;

      expect(pressCount).toBe(1);
    });
  });

  describe("白が休みになった場合", () => {
    beforeEach(() => {
      renderPlay("playing", "black", "white");
    });

    test("画面に文を出さず、読み上げだけで伝えること", () => {
      const status = screen.getByRole("status");

      expect(status.textContent).toBe("白は休み");
      expect(status.className).toContain("sr-only");
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing");
    });

    test("全部黒の盤を見せたまま、マスを押せなくし、結果をまだ出さないこと", () => {
      const cells = within(
        screen.getByRole("group", { name: "詰めリバーシ盤面" }),
      ).getAllByRole<HTMLButtonElement>("button");
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });

      expect(cells.every((cell) => cell.disabled)).toBe(true);
      expect(resultHeading).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    beforeEach(() => {
      renderPlay("result");
    });

    test("スコアと時間と、はずれの手の数を表示すること", () => {
      const score = screen.getByText(`${result.score.total}点（100点満点）`);
      const elapsedTime = screen.getByText("01:20");
      const wrongMoveCount = screen.getByText("2回");

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(wrongMoveCount).toBeTruthy();
    });
  });
});
