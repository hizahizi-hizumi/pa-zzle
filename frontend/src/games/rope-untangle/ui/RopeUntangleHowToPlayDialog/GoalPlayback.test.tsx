import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  formatRopeUntangleArrangement,
  type RopeUntangleArrangement,
} from "@/games/rope-untangle/puzzle/board-notation";
import {
  goalFigure,
  goalMoves,
  moveRopeUntangleFigure,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_MOVE_INTERVAL_MS } = _private;

const clearAnimationLabel = "クリア演出の終わり";
const replayLabel = "始まりの盤面から見せ直す";

// ロープが動く途中は本番の盤の部品が描くので、ここでは渡された盤だけを見る。
vi.mock(
  "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/HowToPlayFigure",
  () => ({
    HowToPlayFigure: ({
      figure,
      clearing,
      onClearAnimationComplete,
    }: {
      figure: RopeUntangleArrangement;
      clearing: boolean;
      onClearAnimationComplete: () => void;
    }) => (
      <>
        <span data-figure={formatRopeUntangleArrangement(figure)} />
        {clearing && (
          <button type="button" onClick={onClearAnimationComplete}>
            クリア演出の終わり
          </button>
        )}
      </>
    ),
  }),
);

function readFigure(): string {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelector<HTMLElement>("[data-figure]")!.dataset.figure!;
}

function listFigures(): string[] {
  const figures = [goalFigure];
  for (const move of goalMoves) {
    figures.push(moveRopeUntangleFigure(figures.at(-1)!, move));
  }
  return figures.map(formatRopeUntangleArrangement);
}

const figures = listFigures();

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("最初の盤面から、間を置いて1手ずつ動かし、全部ほどけた盤面まで見せること", () => {
      const shownFigures = [readFigure()];
      for (const index of goalMoves.keys()) {
        act(() => {
          vi.advanceTimersByTime(
            index === 0 ? GOAL_START_HOLD_MS : GOAL_MOVE_INTERVAL_MS,
          );
        });
        shownFigures.push(readFigure());
      }

      expect(shownFigures).toEqual(figures);
    });

    test("再生している間は、クリア演出を見せず、見せ直すボタンも押せないこと", () => {
      const replayButton = screen.getByRole<HTMLButtonElement>("button", {
        name: replayLabel,
      });

      expect(replayButton.disabled).toBe(true);
      expect(screen.queryByText(clearAnimationLabel)).toBeNull();
    });

    test("最後の手の後にクリア演出を見せ、終わると見せ直すボタンを押せるようにすること", () => {
      for (const _ of goalMoves) {
        act(() => {
          vi.advanceTimersByTime(GOAL_START_HOLD_MS);
        });
      }
      fireEvent.click(screen.getByText(clearAnimationLabel));

      const replayButton = screen.getByRole<HTMLButtonElement>("button", {
        name: replayLabel,
      });

      expect(replayButton.disabled).toBe(false);
      expect(screen.queryByText(clearAnimationLabel)).toBeNull();
    });

    describe("途中で盤面を押した場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByLabelText("全部ほどけた姿まで飛ばす"));
      });

      test("全部ほどけた盤面へ飛ばすこと", () => {
        const shownFigure = readFigure();

        expect(shownFigure).toBe(figures.at(-1));
      });

      test("見せ直すボタンで、最初の盤面に戻ること", () => {
        fireEvent.click(screen.getByRole("button", { name: replayLabel }));

        const shownFigure = readFigure();

        expect(shownFigure).toBe(figures[0]);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(<GoalPlayback />);
    });

    test("途中を見せずに、全部ほどけた盤面へ替えること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });

      const shownFigure = readFigure();

      expect(shownFigure).toBe(figures.at(-1));
    });
  });
});
