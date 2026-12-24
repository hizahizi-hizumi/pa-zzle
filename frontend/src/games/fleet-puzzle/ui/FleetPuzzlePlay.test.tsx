import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import {
  createFleetPuzzleResult,
  type FleetPuzzleResult,
} from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import {
  createInitialFleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import { FleetPuzzlePlay } from "@/games/fleet-puzzle/ui/FleetPuzzlePlay";
import type { GameProgress } from "@/games/play";

const board = parseFleetPuzzleBoard("3x3|21|201|210|L........");
const marks = createInitialFleetPuzzleMarks(board)
  .with(1, "ship")
  .with(2, "water");
const result = createFleetPuzzleResult(
  {
    elapsedMs: 40_000,
    retractedShipCount: 1,
    restartCount: 1,
    undoCount: 2,
    inputCount: 9,
  },
  {
    hiddenCellCount: 8,
    stallCount: 2,
    fleetReadingCount: 1,
    lookaheadCount: 0,
    deepLookaheadCount: 0,
  },
);

afterEach(cleanup);

describe("FleetPuzzlePlay", () => {
  const callbacks = {
    onSelectMark: vi.fn(),
    onTraceStroke: vi.fn(),
    onEndStroke: vi.fn(),
    onCancelStroke: vi.fn(),
    onPressLine: vi.fn(),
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
    playResult: FleetPuzzleResult | null = null,
  ) {
    // 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。
    render(
      <FleetPuzzlePlay
        difficulty="1"
        board={board}
        marks={marks}
        committedMarks={marks}
        selectedMark="ship"
        boardRevision="0"
        operation={null}
        shipDecision={null}
        retractedShipCount={3}
        progress={progress}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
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

    test("表示名と、採点に入る置き直しと経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "戦艦パズル" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("置き直し")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("船の一覧に、見つけた船を分けて示すこと", () => {
      const ships = within(screen.getByRole("list", { name: "船の一覧" }))
        .getAllByRole("listitem")
        .map((ship) => ship.getAttribute("aria-label"));

      expect(ships).toEqual(["2マスの船 1隻中1隻", "1マスの船 1隻中0隻"]);
    });

    test("数字を押すと、その行や列を海で埋める操作を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行目の数字 0/ }));

      expect(callbacks.onPressLine).toHaveBeenCalledWith({
        axis: "row",
        index: 1,
      });
    });

    test("置く物の選んでいるほうを示し、もう片方を押すと選び直しを通知すること", () => {
      const toggle = within(screen.getByRole("group", { name: "置く物" }));
      const pressed = toggle
        .getAllByRole("button")
        .map((button) => [
          button.textContent,
          button.getAttribute("aria-pressed"),
        ]);
      fireEvent.click(toggle.getByRole("button", { name: "海" }));

      expect(pressed).toEqual([
        ["船", "true"],
        ["海", "false"],
      ]);
      expect(callbacks.onSelectMark).toHaveBeenCalledExactlyOnceWith("water");
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("塗っていないマスを海にした盤面を見せること", () => {
      const cell = screen.getByRole("button", { name: /^2行2列/ });

      expect(cell.getAttribute("aria-label")).toBe("2行2列 海");
    });

    test("盤面を押せなくすること", () => {
      const cell = screen.getByRole("button", { name: /^1行1列/ });

      expect((cell as HTMLButtonElement).disabled).toBe(true);
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("採点内訳に、点に入らない待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining(["待った 2回", "盤面を戻す 1回"]),
      );
    });
  });
});
