import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import type { GameProgress } from "@/games/play";
import { createRopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { RopeUntanglePlay } from "@/games/rope-untangle/ui/RopeUntanglePlay";

const tangled = parseRopeUntangleArrangement("8:03-25:");
const solved = parseRopeUntangleArrangement("8:03-45:");
const result = createRopeUntangleResult(
  {
    elapsedMs: 94_000,
    moveCount: 8,
    completionMoveCount: 7,
    undoCount: 1,
    restartCount: 0,
  },
  { minimumMoveCount: 6, lookaheadMoveCount: 3, setAsideMoveCount: 2 },
);

afterEach(cleanup);

describe("RopeUntanglePlay", () => {
  const callbacks = {
    onPressHole: vi.fn(),
    onDropEnd: vi.fn(),
    onReleaseSelection: vi.fn(),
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

  function renderPlay(progress: GameProgress, canUndo = true) {
    const playing = progress === "playing";
    const { board, ropes } = playing ? tangled : solved;
    render(
      <RopeUntanglePlay
        difficulty="3"
        progress={progress}
        board={board}
        ropes={ropes}
        moveCount={8}
        selectedHole={null}
        notice={null}
        elapsedMs={65_000}
        canUndo={canUndo && playing}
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

    test("ゲーム名と手数と経過時間を見出しに出すこと", () => {
      const summary = screen.getByRole("heading", {
        name: "ロープほどき",
      }).parentElement;

      expect(summary?.textContent).toBe("ロープほどき手数8時間01:05");
    });

    test("待ったを知らせること", () => {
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

  describe("取り消す手が無い場合", () => {
    beforeEach(() => {
      renderPlay("playing", false);
    });

    test("待ったを押せなくすること", () => {
      const undo = screen.getByRole<HTMLButtonElement>("button", {
        name: "待った",
      });

      expect(undo.disabled).toBe(true);
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing");
    });

    test("ほどけた盤を見せたまま、穴を押せなくし、結果をまだ出さないこと", () => {
      const holes = within(
        screen.getByRole("group", { name: "ロープほどき盤面" }),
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

    test("スコアと時間と、最短との差を添えた手数を表示すること", () => {
      const score = screen.getByText("87点（100点満点）");
      const elapsedTime = screen.getByText("01:34");
      const moveCount = screen.getByText("8手");
      const moveDelta = screen.getByText(/\+2手/);

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(moveCount).toBeTruthy();
      expect(moveDelta).toBeTruthy();
    });

    test("採点内訳に、効率・速さ・最短手数・完成時の手数・待ったと盤面を戻すの回数を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const values = within(screen.getByRole("dialog")).getAllByText(
        /^(67 \/ 80|20 \/ 20|6手|7手|1回|0回)$/,
      );

      expect(values.map(({ textContent }) => textContent)).toEqual([
        "67 / 80",
        "20 / 20",
        "6手",
        "7手",
        "1回",
        "0回",
      ]);
    });
  });
});
