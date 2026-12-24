import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";

import { GamePlayFrame } from "@/components/GamePlayFrame";
import type { PlayGroundTone } from "@/components/play-ground-tone";
import type { GameProgress } from "@/games/play";

afterEach(cleanup);

function openPlayMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

function renderFrame(
  progress: GameProgress,
  result: string | null,
  {
    entryAnimation,
    groundTone,
    onOpenHowToPlay = vi.fn(),
  }: {
    entryAnimation?: boolean;
    groundTone?: PlayGroundTone;
    onOpenHowToPlay?: () => void;
  } = {},
): void {
  const props: ComponentProps<typeof GamePlayFrame<string>> = {
    progress,
    result,
    title: "テストパズル",
    entryAnimation,
    groundTone,
    metrics: [{ type: "elapsed-time", elapsedMs: 0 }],
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay,
    renderResultScreen: (clearedResult) => <p>結果 {clearedResult}</p>,
    renderSettingsDialog: ({ open, onClose }) =>
      open ? (
        <button type="button" onClick={onClose}>
          設定を閉じる
        </button>
      ) : null,
    children: <main>盤面</main>,
  };
  render(<GamePlayFrame {...props} />);
}

describe("GamePlayFrame", () => {
  describe("結果表示へ進み、評価がある場合", () => {
    beforeEach(() => {
      renderFrame("result", "100点");
    });

    test("盤面の代わりに結果画面を描くこと", () => {
      const resultScreen = screen.queryByText("結果 100点");
      const board = screen.queryByText("盤面");

      expect(resultScreen).not.toBeNull();
      expect(board).toBeNull();
    });
  });

  const boardCases = [
    ["完成演出中", "clearing", "100点"],
    ["結果表示へ進んだが評価が無い", "result", null],
  ] as const;

  describe.each(boardCases)("%sの場合", (_, progress, result) => {
    beforeEach(() => {
      renderFrame(progress, result);
    });

    test("見出しと盤面を描き、結果画面を描かないこと", () => {
      const heading = screen.queryByRole("heading", { name: "テストパズル" });
      const board = screen.queryByText("盤面");
      const resultScreen = screen.queryByText(/^結果/);

      expect(heading).not.toBeNull();
      expect(board).not.toBeNull();
      expect(resultScreen).toBeNull();
    });
  });

  test.each([
    ["渡さなければ、見出しも盤面も", undefined, false],
    ["明るい地では、見出しも盤面も", "light", false],
    ["暗い地では、見出しだけを暗い配色にし、盤面は", "dark", true],
  ] as const)("%s明るい配色のままにすること", (_, groundTone, expected) => {
    renderFrame("playing", null, { groundTone });

    const shownInDark = {
      heading: screen.getByRole("heading").closest(".dark") !== null,
      board: screen.getByText("盤面").closest(".dark") !== null,
    };

    expect(shownInDark).toEqual({ heading: expected, board: false });
  });

  describe("既定の入場演出", () => {
    beforeEach(() => {
      renderFrame("playing", null);
    });

    test("盤面の表示時にフェードインすること", () => {
      const content = screen.getByText("盤面").parentElement;

      expect(content?.classList.contains("animate-in")).toBe(true);
      expect(content?.classList.contains("fade-in")).toBe(true);
    });
  });

  describe("入場演出を無効にした場合", () => {
    beforeEach(() => {
      renderFrame("playing", null, { entryAnimation: false });
    });

    test("盤面をフェードさせずに表示すること", () => {
      const content = screen.getByText("盤面").parentElement;

      expect(content?.classList.contains("animate-in")).toBe(false);
      expect(content?.classList.contains("fade-in")).toBe(false);
    });
  });

  describe("設定メニューを開く場合", () => {
    beforeEach(() => {
      renderFrame("playing", null);
    });

    test("設定を開いて閉じられること", () => {
      openPlayMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "設定" }));
      const opened = screen.queryByRole("button", { name: "設定を閉じる" });
      fireEvent.click(screen.getByRole("button", { name: "設定を閉じる" }));
      const closed = screen.queryByRole("button", { name: "設定を閉じる" });

      expect(opened).not.toBeNull();
      expect(closed).toBeNull();
    });
  });

  describe("メニューを開いた場合", () => {
    let onOpenHowToPlay: () => void;

    beforeEach(() => {
      onOpenHowToPlay = vi.fn();
      renderFrame("playing", null, { onOpenHowToPlay });
      openPlayMenu();
    });

    test("メニューの遊び方で、遊び方を開く操作を通知すること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "遊び方" }));

      expect(onOpenHowToPlay).toHaveBeenCalledOnce();
    });
  });
});
