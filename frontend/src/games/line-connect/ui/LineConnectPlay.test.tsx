import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import { createLineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  type LineConnectDrawing,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import { LineConnectPlay } from "@/games/line-connect/ui/LineConnectPlay";

const board = parseLineConnectBoard(["A.A", "B..", "..B"]);
const idleDrawing: LineConnectDrawing = {
  lines: [
    [[], []],
    [[], []],
  ],
  bastings: [],
  stroke: null,
  selectedCell: null,
};
const selectedDrawing: LineConnectDrawing = {
  lines: [
    [[0, 1], []],
    [[], []],
  ],
  bastings: [],
  stroke: null,
  selectedCell: 1,
};
// 基準時間は 10 + 30×1 + 4×3 = 52秒。
const result = createLineConnectResult(
  {
    elapsedMs: 78_000,
    rerouteCount: 1,
    undoCount: 2,
    restartCount: 0,
    inputCount: 9,
  },
  { cellCount: 30, lineCount: 4, readingCount: 0, lookaheadCount: 0 },
);
const callbacks = {
  onBeginStroke: vi.fn(),
  onTraceStroke: vi.fn(),
  onEndStroke: vi.fn(),
  onCancelStroke: vi.fn(),
  onMoveSelection: vi.fn(),
  onReleaseSelection: vi.fn(),
  onUndo: vi.fn(),
  onRestart: vi.fn(),
  onReplay: vi.fn(),
  onClearAnimationComplete: vi.fn(),
  onStartNewProblem: vi.fn(),
  onOpenGameHome: vi.fn(),
  onBackToAppHome: vi.fn(),
  onOpenHowToPlay: vi.fn(),
  renderSettingsDialog: () => null,
};

function renderPlay(
  props: Partial<ComponentProps<typeof LineConnectPlay>> = {},
) {
  // 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。
  return render(
    <LineConnectPlay
      difficulty="1"
      progress="playing"
      elapsedMs={0}
      result={null}
      recordFeedback={{ kind: "none" }}
      board={board}
      drawing={idleDrawing}
      notice={null}
      rerouteCount={0}
      canUndo={false}
      canRestart={false}
      {...callbacks}
      {...props}
    />,
    { wrapper: MemoryRouter },
  );
}

afterEach(cleanup);

describe("LineConnectPlay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("線を選んでいる場合", () => {
    beforeEach(() => {
      renderPlay({ drawing: selectedDrawing });
    });

    test("矢印キーで、線を進める向きを伝えること", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });

      expect(callbacks.onMoveSelection).toHaveBeenCalledExactlyOnceWith(
        "right",
      );
    });

    test("修飾キーと一緒の矢印キーは受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight", altKey: true });

      expect(callbacks.onMoveSelection).not.toHaveBeenCalled();
    });
  });

  describe("線を選んでいない場合", () => {
    beforeEach(() => {
      renderPlay();
      screen.getByRole("button", { name: "1行1列 丸1" }).focus();
    });

    test("矢印キーで、その向きのマスへフォーカスを移すこと", () => {
      fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });

      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "2行1列 丸2",
      );
      expect(callbacks.onMoveSelection).not.toHaveBeenCalled();
    });
  });

  describe("操作の結果を知らせる場合", () => {
    const cases = [
      [
        "つながった線",
        { id: 1, change: "connected", line: 0 },
        idleDrawing,
        "線1がつながった",
      ],
      [
        "通れない丸",
        { id: 1, change: "blocked", cell: 3, reason: "other-terminal" },
        idleDrawing,
        "違う数字の丸の上は通れない",
      ],
      [
        "引いた下書きの線",
        { id: 1, change: "basted", head: 5 },
        idleDrawing,
        "下書きの線の端は2行3列",
      ],
      [
        "消した下書きの線",
        { id: 1, change: "unbasted", head: null },
        idleDrawing,
        "下書きの線を消した",
      ],
      [
        "余ったマス",
        { id: 1, change: "connected", line: 1 },
        {
          lines: [
            [[0, 1, 2], []],
            [[3, 4, 5, 8], []],
          ],
          bastings: [],
          stroke: null,
          selectedCell: null,
        },
        "線2がつながった。空きマスが2個残っている",
      ],
    ] as const;

    test.each(cases)("%sを読み上げること", (_, notice, drawing, expected) => {
      renderPlay({ notice, drawing });
      const status = screen.getByRole("status");

      expect(status.textContent).toBe(expected);
    });
  });

  describe("全部つないでマスが余った場合", () => {
    const leftoverDrawing: LineConnectDrawing = {
      ...idleDrawing,
      lines: [
        [[0, 1, 2], []],
        [[3, 4, 5, 8], []],
      ],
    };
    describe("指を離している場合", () => {
      beforeEach(() => {
        renderPlay({ drawing: leftoverDrawing });
      });

      test("盤の下の文で知らせること", () => {
        const notice = screen.queryByText("空きマスがあります");

        expect(notice).not.toBeNull();
      });
    });

    describe("引き直そうとなぞっている場合", () => {
      const { drawing } = traceLineConnectStroke(
        board,
        beginLineConnectStroke(leftoverDrawing, 5),
        { from: 5, to: 4, horizontalFirst: true },
      );

      beforeEach(() => {
        renderPlay({ drawing });
      });

      test("盤の下の文を出さないこと", () => {
        const notice = screen.queryByText("空きマスがあります");

        expect(notice).toBeNull();
      });
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "clearing", result });
    });

    test("操作を受けない盤面を見せ、結果画面をまだ出さないこと", () => {
      const boardGroup = screen.getByRole("group", {
        name: `${LINE_CONNECT_DISPLAY_NAME}盤面 3行3列`,
      });
      const buttons =
        within(boardGroup).getAllByRole<HTMLButtonElement>("button");

      expect(buttons.every((button) => button.disabled)).toBe(true);
      expect(screen.queryByRole("region", { name: "プレイ結果" })).toBeNull();
    });
  });

  describe("完成演出を終えた場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "result", result });
    });

    test("時間と引き直しを主な成績として表示すること", () => {
      const terms = screen.getAllByRole("term").map((term) => term.textContent);

      expect(terms).toEqual(["時間", "引き直し"]);
    });

    test("採点した点数を表示すること", () => {
      const score = within(screen.getByRole("region", { name: "スコア" }));

      expect(score.getByText("78点（100点満点）")).toBeTruthy();
    });

    test("採点内訳に、点の元になる引き直しの回数と基準時間を表示すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const details = within(screen.getByRole("dialog"));
      const listed = ["引き直し", "基準時間"].map(
        (label) =>
          details.getByText(label, { selector: "dt" }).nextElementSibling
            ?.textContent,
      );

      expect(listed).toEqual(["1回", "00:52"]);
    });
  });
});
