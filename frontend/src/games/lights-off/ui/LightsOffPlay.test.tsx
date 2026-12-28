import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { createLightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { LightsOffPlay } from "@/games/lights-off/ui/LightsOffPlay";
import type { GameProgress } from "@/games/play";

const { board, flags: lights } = parseLightsOffGrid(["-#-", "###", "-#-"]);
const noFlags = lights.map(() => false);
const presses = parseLightsOffGrid(["---", "-#-", "---"]).flags;
const result = createLightsOffResult(
  {
    elapsedMs: 80_000,
    pressCount: 12,
    markedCellCount: 8,
    removedMarkCount: 1,
    restartCount: 1,
  },
  { minimumPressCount: 6, imaginedPressCount: 8 },
);

afterEach(cleanup);

describe("LightsOffPlay", () => {
  const callbacks = {
    onPressCell: vi.fn(),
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
      <LightsOffPlay
        difficulty="3"
        progress={progress}
        board={board}
        lights={playing ? lights : noFlags}
        presses={playing ? noFlags : presses}
        markedCellCount={7}
        minimumPressCount={6}
        elapsedMs={65_000}
        canRestart
        operation={playing ? null : { id: 1, cellIndex: 4, marked: true }}
        result={playing ? null : result}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
      { wrapper: MemoryRouter },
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

    test("ゲーム名と、印の付いたマスの数・最少の数・経過時間を見出しに出すこと", () => {
      const heading = screen.getByRole("heading", { name: "消灯パズル" });
      const markedCells = screen.getByText("印のマス").parentElement;
      const minimum = screen.getByText("6マスで消える");
      const elapsedTime = screen.getByText("時間").parentElement;

      expect(heading).toBeTruthy();
      expect(markedCells?.textContent).toBe("印のマス7");
      expect(minimum).toBeTruthy();
      expect(elapsedTime?.textContent).toBe("時間01:05");
    });

    test("押したマスを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "2行2列 点灯" }));

      expect(callbacks.onPressCell).toHaveBeenCalledExactlyOnceWith(4);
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
        openMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing");
    });

    test("消えた盤を見せたまま、マスを押せなくし、結果をまだ出さないこと", () => {
      const cells = within(
        screen.getByRole("group", { name: "消灯パズル盤面" }),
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

    test("スコアと時間と、減点になった後から消した印・余分な印の数を表示すること", () => {
      const score = screen.getByText("82点（100点満点）");
      const elapsedTime = screen.getByText("01:20");
      const removedMarks = screen.getByText("後から消した印").parentElement;
      const extraMarks = screen.getByText("余分な印").parentElement;

      expect(score).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(removedMarks?.textContent).toContain("1個");
      expect(extraMarks?.textContent).toContain("2個");
    });

    test("採点内訳に、正確さ・速さと、減点になった後から消した印・余分な印の数と、最少を出すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const values = within(screen.getByRole("dialog")).getAllByText(
        /^(45 \/ 60|37 \/ 40|1個|2個|6マス)$/,
      );

      expect(values.map(({ textContent }) => textContent)).toEqual([
        "45 / 60",
        "37 / 40",
        "1個",
        "2個",
        "6マス",
      ]);
    });
  });
});
