import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
} from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { MemoryRouter } from "react-router";
import type { MinesweeperInputMode } from "@/games/minesweeper/input-mode";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { MinesweeperPlay } from "@/games/minesweeper/ui/MinesweeperPlay";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

afterEach(cleanup);

function openPlayMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("MinesweeperPlay", () => {
  describe("プレイ中の場合", () => {
    const visibleCells: readonly MinesweeperVisibleCell[] = [
      { state: "hidden" },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "hidden" },
      { state: "hidden" },
    ];
    let onToggleFlag: (cellIndex: number) => void;
    let onRevealCell: (cellIndex: number) => void;
    let onChangeInputMode: (inputMode: MinesweeperInputMode) => void;
    let onReplay: () => void;
    let onStartNewProblem: () => void;
    let onOpenGameHome: () => void;
    let onBackToAppHome: () => void;
    let onOpenHowToPlay: () => void;

    beforeEach(() => {
      onToggleFlag = vi.fn();
      onRevealCell = vi.fn();
      onChangeInputMode = vi.fn();
      onReplay = vi.fn();
      onStartNewProblem = vi.fn();
      onOpenGameHome = vi.fn();
      onBackToAppHome = vi.fn();
      onOpenHowToPlay = vi.fn();
      render(
        <MinesweeperPlay
          renderSettingsDialog={() => null}
          difficulty="1"
          rows={2}
          columns={2}
          mineCount={1}
          flagCount={0}
          mistakeCount={0}
          elapsedMs={0}
          visibleCells={visibleCells}
          progress="playing"
          result={null}
          recordFeedback={{ kind: "none" }}
          operation={null}
          inputMode="reveal"
          onChangeInputMode={onChangeInputMode}
          onRevealCell={onRevealCell}
          onToggleFlag={onToggleFlag}
          onChordCell={vi.fn()}
          onReplay={onReplay}
          onStartNewProblem={onStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onBackToAppHome={onBackToAppHome}
          onOpenHowToPlay={onOpenHowToPlay}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("ブランドの1行組の下にゲーム名を表示すること", () => {
      const brand = screen.getByRole("img", { name: "pa-zzle" });
      const gameName = screen.getByRole("heading", {
        name: "マインスイーパー",
      });

      expect(brand).toBeTruthy();
      expect(gameName).toBeTruthy();
    });

    test("左上の戻る操作でゲームのホームへの移動を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(onOpenGameHome).toHaveBeenCalledOnce();
      expect(onBackToAppHome).not.toHaveBeenCalled();
    });

    test("メニューの問題選択でゲームのホームへの移動を通知すること", () => {
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
      fireEvent.click(screen.getByRole("menuitem", { name: "問題選択" }));

      expect(onOpenGameHome).toHaveBeenCalledOnce();
      expect(onBackToAppHome).not.toHaveBeenCalled();
    });

    test("メニューのリセットで同じ問題の新しいプレイの開始を通知すること", () => {
      openPlayMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "リセット" }));

      expect(onReplay).toHaveBeenCalledOnce();
      expect(onStartNewProblem).not.toHaveBeenCalled();
    });

    test("メニューの別の問題で新しい問題の開始を通知すること", () => {
      openPlayMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "別の問題" }));

      expect(onStartNewProblem).toHaveBeenCalledOnce();
      expect(onReplay).not.toHaveBeenCalled();
    });

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        openPlayMenu();
      });

      test("メニューの遊び方で、遊び方を開く操作を通知すること", () => {
        fireEvent.click(screen.getByRole("menuitem", { name: "遊び方" }));

        expect(onOpenHowToPlay).toHaveBeenCalledOnce();
      });
    });

    describe("検証情報を開く操作を渡さない場合", () => {
      test("メニューに検証情報を出さないこと", () => {
        openPlayMenu();

        const item = screen.queryByRole("menuitem", { name: "検証情報" });
        expect(item).toBeNull();
      });
    });

    test("旗モードの切り替えが初期状態で押されていないこと", () => {
      const toggle = screen.getByRole("button", { name: /^旗 / });

      expect(toggle.getAttribute("aria-pressed")).toBe("false");
    });

    test("「旗」を押すと、旗に切り替えることを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^旗 / }));

      expect(onChangeInputMode).toHaveBeenCalledWith("flag");
    });
  });

  describe("旗に切り替えている場合", () => {
    const visibleCells: readonly MinesweeperVisibleCell[] = [
      { state: "hidden" },
      { state: "hidden" },
    ];
    let onRevealCell: (cellIndex: number) => void;
    let onToggleFlag: (cellIndex: number) => void;
    let onChangeInputMode: (inputMode: MinesweeperInputMode) => void;

    beforeEach(() => {
      onRevealCell = vi.fn();
      onToggleFlag = vi.fn();
      onChangeInputMode = vi.fn();
      render(
        <MinesweeperPlay
          renderSettingsDialog={() => null}
          difficulty="1"
          rows={1}
          columns={2}
          mineCount={1}
          flagCount={0}
          mistakeCount={0}
          elapsedMs={0}
          visibleCells={visibleCells}
          progress="playing"
          result={null}
          recordFeedback={{ kind: "none" }}
          operation={null}
          inputMode="flag"
          onChangeInputMode={onChangeInputMode}
          onRevealCell={onRevealCell}
          onToggleFlag={onToggleFlag}
          onChordCell={vi.fn()}
          onReplay={vi.fn()}
          onStartNewProblem={vi.fn()}
          onOpenGameHome={vi.fn()}
          onBackToAppHome={vi.fn()}
          onOpenHowToPlay={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("「旗」を押された状態で見せること", () => {
      const pressed = screen
        .getByRole("button", { name: /^旗 / })
        .getAttribute("aria-pressed");

      expect(pressed).toBe("true");
    });

    test("未開示マスを押すと旗操作を通知すること", () => {
      fireEvent.click(screen.getByLabelText("マス 1 未開示"));

      expect(onToggleFlag).toHaveBeenCalledWith(0);
      expect(onRevealCell).not.toHaveBeenCalled();
    });

    test("「開く」を押すと、開くに切り替えることを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "開く" }));

      expect(onChangeInputMode).toHaveBeenCalledWith("reveal");
    });
  });

  describe("検証情報を開く操作を渡した場合", () => {
    let onOpenDiagnostics: () => void;

    beforeEach(() => {
      onOpenDiagnostics = vi.fn();
      render(
        <MinesweeperPlay
          renderSettingsDialog={() => null}
          difficulty="1"
          rows={2}
          columns={2}
          mineCount={1}
          flagCount={0}
          mistakeCount={0}
          elapsedMs={0}
          visibleCells={[
            { state: "hidden" },
            { state: "revealed", adjacentMineCount: 1, settled: false },
            { state: "hidden" },
            { state: "hidden" },
          ]}
          progress="playing"
          result={null}
          recordFeedback={{ kind: "none" }}
          operation={null}
          inputMode="reveal"
          onChangeInputMode={vi.fn()}
          onRevealCell={vi.fn()}
          onToggleFlag={vi.fn()}
          onChordCell={vi.fn()}
          onReplay={vi.fn()}
          onStartNewProblem={vi.fn()}
          onOpenGameHome={vi.fn()}
          onBackToAppHome={vi.fn()}
          onOpenHowToPlay={vi.fn()}
          onClearAnimationComplete={vi.fn()}
          onOpenDiagnostics={onOpenDiagnostics}
        />,
      );
    });

    test("メニューの検証情報で検証情報を開く操作を通知すること", () => {
      openPlayMenu();
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      expect(onOpenDiagnostics).toHaveBeenCalledOnce();
    });
  });

  describe("地雷を踏んだ後の場合", () => {
    const visibleCells: readonly MinesweeperVisibleCell[] = [
      { state: "steppedMine" },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "hidden" },
      { state: "hidden" },
    ];
    let onRevealCell: (cellIndex: number) => void;
    let onToggleFlag: (cellIndex: number) => void;

    beforeEach(() => {
      onRevealCell = vi.fn();
      onToggleFlag = vi.fn();
      render(
        <MinesweeperPlay
          renderSettingsDialog={() => null}
          difficulty="1"
          rows={2}
          columns={2}
          mineCount={1}
          flagCount={0}
          mistakeCount={1}
          elapsedMs={65_000}
          visibleCells={visibleCells}
          progress="playing"
          result={null}
          recordFeedback={{ kind: "none" }}
          operation={null}
          inputMode="reveal"
          onChangeInputMode={vi.fn()}
          onRevealCell={onRevealCell}
          onToggleFlag={onToggleFlag}
          onChordCell={vi.fn()}
          onReplay={vi.fn()}
          onStartNewProblem={vi.fn()}
          onOpenGameHome={vi.fn()}
          onBackToAppHome={vi.fn()}
          onOpenHowToPlay={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("ヘッダーにミス数と経過時間を表示すること", () => {
      const mistakeMetric = screen.getByText("ミス").parentElement;
      const timeMetric = screen.getByText("時間").parentElement;

      expect(mistakeMetric?.textContent).toBe("ミス1");
      expect(timeMetric?.textContent).toBe("時間01:05");
    });

    test("踏んだ地雷を押しても開示も旗操作も通知しないこと", () => {
      const steppedMine = screen.getByRole("button", {
        name: "マス 1 踏んだ地雷",
      });
      fireEvent.click(steppedMine);
      fireEvent.contextMenu(steppedMine);

      expect(onRevealCell).not.toHaveBeenCalled();
      expect(onToggleFlag).not.toHaveBeenCalled();
    });

    test("プレイを続けられること", () => {
      fireEvent.click(screen.getByRole("button", { name: "マス 3 未開示" }));

      expect(onRevealCell).toHaveBeenCalledWith(2);
    });
  });

  describe("クリア演出中の場合", () => {
    const visibleCells: readonly MinesweeperVisibleCell[] = [
      { state: "mine", flagged: false },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "revealed", adjacentMineCount: 1, settled: false },
    ];
    let onRevealCell: (cellIndex: number) => void;

    beforeEach(() => {
      onRevealCell = vi.fn();
      render(
        <MinesweeperPlay
          {...createResultProps()}
          visibleCells={visibleCells}
          progress="clearing"
          operation={null}
          inputMode="reveal"
          onChangeInputMode={vi.fn()}
          onRevealCell={onRevealCell}
        />,
      );
    });

    test("最終盤面を見せて結果画面への遷移を待つこと", () => {
      const resultHeading = screen.queryByRole("heading", {
        name: "プレイ結果",
      });
      const mine = screen.getByRole("button", { name: "マス 1 地雷" });

      expect(resultHeading).toBeNull();
      expect(mine).toBeTruthy();
    });

    test("旗と地雷の数を残し、切り替えは操作できなくすること", () => {
      const flagCount = screen.getByText(/^旗 /);
      const mineCount = screen.getByText(/^地雷 /);
      const inertArea = flagCount.closest("[inert]");

      expect(inertArea?.contains(mineCount)).toBe(true);
    });

    test("盤面の操作を通知しないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /マス 2/ }));

      expect(onRevealCell).not.toHaveBeenCalled();
    });
  });

  describe("採点結果を表示している場合", () => {
    let onReplay: () => void;
    let onStartNewProblem: () => void;
    let onOpenGameHome: () => void;
    let onBackToAppHome: () => void;

    beforeEach(() => {
      onReplay = vi.fn();
      onStartNewProblem = vi.fn();
      onOpenGameHome = vi.fn();
      onBackToAppHome = vi.fn();
      render(
        <MinesweeperPlay
          {...createResultProps()}
          onReplay={onReplay}
          onStartNewProblem={onStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onBackToAppHome={onBackToAppHome}
        />,
      );
    });

    test("共通の結果階層で採点結果と主要成績を表示すること", () => {
      const brand = screen.getByRole("img", { name: "pa-zzle" });
      const heading = screen.getByRole("heading", { name: "プレイ結果" });

      const difficulty = screen.getByText("レベル 1");
      const score = screen.getByText("77点（100点満点）");
      const timeMetric = screen
        .getByText("時間")
        .closest(".result-quiet-metric");
      const mistakeMetric = screen
        .getByText("ミス")
        .closest(".result-quiet-metric");

      expect(brand).toBeTruthy();
      expect(heading).toBeTruthy();

      expect(difficulty).toBeTruthy();
      expect(score).toBeTruthy();
      expect(timeMetric?.textContent).toBe("時間00:25基準差 +00:04");
      expect(mistakeMetric?.textContent).toBe("ミス1回");
    });

    test("スコアの内訳と採点基準を開けること", () => {
      fireEvent.click(screen.getByText("採点内訳"));

      expect(screen.getByText("45 / 60")).toBeTruthy();
      expect(screen.getByText("32 / 40")).toBeTruthy();
      expect(screen.getByText(/踏んだ地雷1個につき15点を減らす/)).toBeTruthy();
      expect(
        screen.getByText(
          /盤面把握5秒 \+ 開く操作の最小2回 × 2秒 \+ 地雷3個 × 4秒/,
        ),
      ).toBeTruthy();
    });

    test.each([
      ["次の問題", "onStartNewProblem"],
      ["もう一度", "onReplay"],
      ["問題選択", "onOpenGameHome"],
    ] as const)("%sで対応する次の行動を通知すること", (name, handler) => {
      const handlers = {
        onStartNewProblem,
        onReplay,
        onOpenGameHome,
        onBackToAppHome,
      };

      fireEvent.click(screen.getByRole("button", { name }));

      expect(handlers[handler]).toHaveBeenCalledOnce();
    });

    test("検証情報を開く操作を渡さなければ結果画面に検証情報を出さないこと", () => {
      const diagnostics = screen.queryByRole("button", { name: "検証情報" });

      expect(diagnostics).toBeNull();
    });
  });

  describe("自己ベスト更新がある結果表示の場合", () => {
    beforeEach(() => {
      render(
        <MinesweeperPlay
          {...createResultProps()}
          recordFeedback={{
            kind: "updated",
            improvements: [
              {
                id: "time-delta-ms",
                label: "基準時間との差",
                previous: "+00:09",
                current: "+00:04",
                improvement: "5秒短縮",
              },
            ],
          }}
        />,
      );
    });

    test("採点結果に続けて更新した指標と前後の値を表示すること", () => {
      const bestUpdate =
        screen.getByLabelText(/基準時間との差の自己ベスト更新/);
      expect(bestUpdate).toBeTruthy();
      expect(bestUpdate.getAttribute("aria-label")).toContain(
        "+00:09から+00:04",
      );
      expect(bestUpdate.getAttribute("aria-label")).toContain("5秒短縮");
    });
  });

  describe("検証情報を開く操作を渡した結果表示の場合", () => {
    let onOpenDiagnostics: () => void;

    beforeEach(() => {
      onOpenDiagnostics = vi.fn();
      render(
        <MinesweeperPlay
          {...createResultProps()}
          onOpenDiagnostics={onOpenDiagnostics}
        />,
      );
    });

    test("結果画面から検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("button", { name: "検証情報" }));

      expect(onOpenDiagnostics).toHaveBeenCalledOnce();
    });
  });
});

function createResultProps(): ComponentProps<typeof MinesweeperPlay> {
  return {
    difficulty: "1",
    rows: 2,
    columns: 2,
    mineCount: 1,
    flagCount: 0,
    mistakeCount: 1,
    elapsedMs: 25_000,
    visibleCells: [
      { state: "steppedMine" },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "revealed", adjacentMineCount: 1, settled: false },
      { state: "revealed", adjacentMineCount: 1, settled: false },
    ],
    progress: "result",
    result: {
      elapsedMs: 25_000,
      mistakeCount: 1,
      minimumOpenCount: 2,
      mineCount: 3,
      speedRule: { fullScoreMs: 21_000, zeroScoreMs: 42_000 },
      timeDeltaMs: 4_000,
      score: { total: 77, breakdown: { accuracy: 45, speed: 32 } },
    },
    recordFeedback: { kind: "none" } as const,
    operation: null,
    inputMode: "reveal" as const,
    onChangeInputMode: vi.fn(),
    onRevealCell: vi.fn(),
    onToggleFlag: vi.fn(),
    onChordCell: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
  };
}
