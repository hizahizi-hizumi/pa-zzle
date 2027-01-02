import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { createPegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";
import { PegSolitairePlay } from "@/games/peg-solitaire/ui/PegSolitairePlay";
import type { GameProgress } from "@/games/play";

const { board, pegs } = parsePegSolitaireGrid(["##..#"]);
const { pegs: lastPeg } = parsePegSolitaireGrid(["..#.."]);
/** 基準時間は 10秒 + 9手×3秒 + 21×3秒 = 100秒。 */
const result = createPegSolitaireResult(
  {
    elapsedMs: 110_000,
    undoCount: 2,
    restartCount: 1,
    retractedJumpCount: 5,
  },
  { pegCount: 10, readPositionCount: 12 },
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PegSolitairePlay", () => {
  const callbacks = {
    onOperate: vi.fn(),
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

  function renderPlay(progress: GameProgress, { isStuck = false } = {}) {
    const playing = progress === "playing";
    render(
      <PegSolitairePlay
        difficulty="3"
        progress={progress}
        board={board}
        pegs={playing ? pegs : lastPeg}
        selectedHoleIndex={null}
        operation={null}
        isStuck={isStuck}
        elapsedMs={65_000}
        canUndo={playing}
        canRestart={playing}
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
        name: "ペグソリティア",
      }).parentElement;

      expect(summary?.textContent).toBe("ペグソリティア時間01:05");
    });

    test("押した穴を知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "1行1列 ペグ" }));

      expect(callbacks.onOperate).toHaveBeenCalledExactlyOnceWith({
        type: "press",
        holeIndex: 0,
      });
    });

    test("待ったを押せ、行き詰まりの知らせは出さないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const notice = screen.getByRole("status").textContent;

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
      expect(notice).toBe("");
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

  describe("どのペグも跳べない場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay("playing", { isStuck: true });
    });

    test("最後の手の動きが終わってから、跳べないことを知らせ、待ったの名前を添えること", () => {
      const noticeDuringJump = screen.getByRole("status").textContent;
      act(() => {
        vi.advanceTimersByTime(JUMP_END_MS);
      });

      const notice = screen.getByRole("status").textContent;
      const undoName = screen.getByText("待った");

      expect(noticeDuringJump).toBe("");
      expect(notice).toBe("どのペグも跳べない");
      expect(undoName).not.toBeNull();
    });

    test("待ったの名前を押しても、1手戻すこと", () => {
      act(() => {
        vi.advanceTimersByTime(JUMP_END_MS);
      });
      fireEvent.click(screen.getByText("待った"));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing");
    });

    test("最後の1つが残った盤を見せたまま、操作を受けず、結果をまだ出さないこと", () => {
      const holes = within(
        screen.getByRole("group", { name: "ペグソリティア盤面" }),
      ).getAllByRole<HTMLButtonElement>("button");
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });

      expect(holes.every((hole) => hole.disabled)).toBe(true);
      expect(resultHeading).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    beforeEach(() => {
      renderPlay("result");
    });

    test("スコアと時間と、取り消した手の数を表示すること", () => {
      const score = screen.getByText("87点（100点満点）");
      const elapsedTime = screen.getByText("01:50");
      const retractedJumps = screen.getByText("5手");

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(retractedJumps).toBeTruthy();
    });

    test("採点内訳に、安定性・速さと、待ったと盤面を戻すの回数を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const values = within(screen.getByRole("dialog")).getAllByText(
        /^(58 \/ 70|29 \/ 30|2回|1回)$/,
      );

      expect(values.map(({ textContent }) => textContent)).toEqual([
        "58 / 70",
        "29 / 30",
        "2回",
        "1回",
      ]);
    });
  });
});
