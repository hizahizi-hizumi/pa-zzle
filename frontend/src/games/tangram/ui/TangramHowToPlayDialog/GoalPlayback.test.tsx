import { act, cleanup, render, screen } from "@testing-library/react";

import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import { tangramClearHold } from "@/games/tangram/ui/board/clear/clear-timing";
import { goalFigure } from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/tangram/ui/TangramHowToPlayDialog/GoalPlayback";

const { goalScenes, getSceneDurationMs } = _private;

describe("goalScenes", () => {
  test("全部のピースが手元にある盤面から始め、影を埋めて終えること", () => {
    const [first] = goalScenes;
    const last = goalScenes.at(-1);

    expect(first?.puzzleState.every(({ position }) => position === null)).toBe(
      true,
    );
    expect(isTangramSolved(goalFigure.board, last!.puzzleState)).toBe(true);
  });

  test("どの手でも盤面が変わること", () => {
    const stalled = goalScenes.filter(
      ({ puzzleState }, index) =>
        puzzleState === goalScenes[index - 1]?.puzzleState,
    );

    expect(stalled).toEqual([]);
  });
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(<GoalPlayback />);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  test("影を埋め終えて演出が終わると、見せ直せるようにすること", () => {
    for (const sceneIndex of goalScenes.keys()) {
      act(() => vi.advanceTimersByTime(getSceneDurationMs(sceneIndex)));
    }
    act(() => vi.advanceTimersByTime(tangramClearHold.animationMs));

    const replay = screen.getByRole("button", {
      name: "始まりの盤面から見せ直す",
    });

    expect(replay.hasAttribute("disabled")).toBe(false);
  });
});
