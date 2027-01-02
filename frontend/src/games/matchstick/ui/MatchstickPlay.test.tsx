import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { createMatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { MatchstickPlay } from "@/games/matchstick/ui/MatchstickPlay";
import type { GameProgress } from "@/games/play";

const puzzle = {
  startBoard: createMatchstickBoard("7+1=2"),
  moveLimit: 2,
} as const;
const answerBoard = createMatchstickBoard("7-1=6");
/** 基準時間は 12秒 + 2×2秒 + 10×3秒 + 20×0.7秒 = 60秒。 */
const result = createMatchstickResult(
  { elapsedMs: 60_000, missedPlacementCount: 2 },
  { moveLimit: 2, calculationCount: 10, unfilteredCalculationCount: 20 },
);

afterEach(cleanup);

describe("MatchstickPlay", () => {
  const callbacks = {
    onLiftStick: vi.fn(),
    onReleaseStick: vi.fn(),
    onMoveStick: vi.fn(),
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
      <MatchstickPlay
        difficulty="2"
        progress={progress}
        puzzle={puzzle}
        board={playing ? puzzle.startBoard : answerBoard}
        liftedStick={null}
        operation={null}
        refusal={null}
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

    test("ゲーム名と、あと何本動かせるかと、経過時間を見出しに出すこと", () => {
      const summary = screen.getByRole("heading", {
        name: "マッチ棒パズル",
      }).parentElement;

      expect(summary?.textContent).toBe("マッチ棒パズルあと2本時間01:05");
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

    test("正しい式を見せたまま、棒を持てなくし、結果をまだ出さないこと", () => {
      const sticks = within(
        screen.getByRole("group", { name: "マッチ棒パズル盤面" }),
      ).getAllByRole<HTMLButtonElement>("button");
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });

      expect(sticks.every(({ disabled }) => disabled)).toBe(true);
      expect(resultHeading).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    beforeEach(() => {
      renderPlay("result");
    });

    test("スコアと時間とミスを表示すること", () => {
      const score = screen.getByText("86点（100点満点）");
      const elapsedTime = screen.getByText("01:00");
      const mistakeCount = screen.getByText("2回");

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(mistakeCount).toBeTruthy();
    });

    test("採点内訳に、正確さと速さを出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const values = within(screen.getByRole("dialog")).getAllByText(
        /^(46 \/ 60|40 \/ 40)$/,
      );

      expect(values.map(({ textContent }) => textContent)).toEqual([
        "46 / 60",
        "40 / 40",
      ]);
    });
  });
});
