import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { goalLineCount } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_LINE_INTERVAL_MS } = _private;

function createFinishedAnimation() {
  return { cancel: vi.fn(), finish: vi.fn(), finished: Promise.resolve() };
}

const animate = vi.fn(createFinishedAnimation);

/** 柵が立つ動きは数えず、クリア演出で動いた部品だけを数える。 */
function countClearAnimations(): number {
  const clearPartSelector = Object.values(loopClearParts)
    .map((part) => `[${part}]`)
    .join(",");
  return animate.mock.contexts.filter((element) =>
    (element as unknown as Element).matches(clearPartSelector),
  ).length;
}

/** 立てた柵の数。柵の端の杭を2度数える。 */
function countLines(): number {
  const marks = Array.from(document.querySelectorAll("[data-dot]"), (dot) =>
    Array.from(dot.textContent?.matchAll(/に柵/g) ?? []),
  ).flat();
  return marks.length / 2;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

async function passTime(milliseconds: number) {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

beforeEach(() => {
  animate.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    render(<GoalPlayback />);
  });

  test("何も立てていない盤面から始め、間を置いて柵を1つずつ立てていくこと", async () => {
    const before = countLines();
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS);

    const after = countLines();

    expect([before, after]).toEqual([0, 2]);
  });

  test("輪を囲い終えてクリア演出を見せたら、見せ直せること", async () => {
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS * goalLineCount);
    await act(() => vi.runAllTimersAsync());

    const lines = countLines();
    const clearAnimationCount = countClearAnimations();
    const replayable = !getReplayButton().disabled;

    expect(lines).toBe(goalLineCount);
    expect(clearAnimationCount).toBeGreaterThan(0);
    expect(replayable).toBe(true);
  });

  test("クリア演出の途中で飛ばすと、残りの動きを始めずに見せ直せること", async () => {
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS * goalLineCount);
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));
    const animationCount = animate.mock.calls.length;
    await act(() => vi.runAllTimersAsync());

    const replayable = !getReplayButton().disabled;

    expect(countLines()).toBe(goalLineCount);
    expect(replayable).toBe(true);
    expect(animate).toHaveBeenCalledTimes(animationCount);
  });

  test("柵を立てている途中で飛ばすと、残りの柵の動きもクリア演出も見せず、完成した姿にすること", async () => {
    await passTime(GOAL_START_HOLD_MS);
    animate.mockClear();
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));
    await act(() => vi.runAllTimersAsync());

    const lines = countLines();

    expect(lines).toBe(goalLineCount);
    expect(animate).not.toHaveBeenCalled();
  });

  test("飛ばすと輪ができた姿にし、見せ直すと何も立てていない盤面へ戻すこと", () => {
    // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));
    const skipped = countLines();
    fireEvent.click(getReplayButton());

    const restarted = countLines();

    expect([skipped, restarted]).toEqual([goalLineCount, 0]);
  });
});

describe("クリア演出の途中で親が描き直した場合", () => {
  beforeEach(async () => {
    const { rerender } = render(<GoalPlayback />);
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS * goalLineCount);
    animate.mockClear();
    rerender(<GoalPlayback />);
  });

  test("演出を流し直さないこと", () => {
    expect(animate).not.toHaveBeenCalled();
  });
});

describe("GoalPlayback を動きを減らす設定で開いた場合", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    render(<GoalPlayback />);
  });

  test("始まりの盤面を見せてから、輪ができた姿へ1度に替えること", async () => {
    const before = countLines();
    await passTime(GOAL_START_HOLD_MS);

    const after = countLines();

    expect([before, after]).toEqual([0, goalLineCount]);
  });
});
