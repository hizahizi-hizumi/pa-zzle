import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalBulbCells } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;
const goalBulbCount = goalBulbCells.length;

function countBulbs(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.includes("電球")).length;
}

/** 動かした要素を記録する、Web Animations API の動き。すぐ終わる動きとして返す。 */
const animate = vi.fn((_keyframes?: Keyframe[] | null) => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

function isReplayEnabled(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  }).disabled;
}

/** 電球を1つずつ置き、全部置いて完成演出を始めるまで、手ごとに描きながら進める。 */
function playUntilCelebration() {
  act(() => {
    vi.advanceTimersByTime(GOAL_START_HOLD_MS);
  });
  for (let placed = 1; placed <= goalBulbCount; placed += 1) {
    act(() => {
      vi.advanceTimersByTime(GOAL_PLACE_INTERVAL_MS);
    });
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  animate.mockClear();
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

  test("何も置いていない盤面から始めること", () => {
    const bulbs = countBulbs();

    expect(bulbs).toBe(0);
  });

  test("間を置いて電球を1つずつ置いていくこと", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PLACE_INTERVAL_MS);
    });

    const bulbs = countBulbs();

    expect(bulbs).toBe(2);
  });

  test("最後には答えの電球を全部置くこと", () => {
    act(() => {
      vi.advanceTimersByTime(
        GOAL_START_HOLD_MS + goalBulbCount * GOAL_PLACE_INTERVAL_MS,
      );
    });

    const bulbs = countBulbs();

    expect(bulbs).toBe(goalBulbCount);
  });

  test("飛ばすと、照らし終えた姿にして見せ直すボタンを出すこと", () => {
    // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
    fireEvent.click(screen.getByLabelText("照らし終えた姿まで飛ばす"));

    const bulbs = countBulbs();

    expect(bulbs).toBe(goalBulbCount);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "始まりの盤面から見せ直す",
      }).disabled,
    ).toBe(false);
  });

  test("置いた電球ごとに、ふくらむ動きを一度だけ流すこと", () => {
    playUntilCelebration();

    // 置いた電球がふくらむ動きは、小さい姿から始まる。完成演出の動きは数えない。
    const bulbAnimations = animate.mock.calls.filter(
      ([keyframes], index) =>
        keyframes?.[0]?.transform === "scale(0.6)" &&
        (animate.mock.contexts[index] as Element).matches("[data-bulb]"),
    );

    expect(bulbAnimations).toHaveLength(goalBulbCount);
  });

  test("完成演出を終えたら見せ直すボタンを出し、押すと何も置いていない盤面から見せ直すこと", async () => {
    playUntilCelebration();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const replayable = isReplayEnabled();
    fireEvent.click(
      screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
    );

    const bulbs = countBulbs();

    expect(replayable).toBe(true);
    expect(bulbs).toBe(0);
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

  test("始まりの盤面を見せてから、照らし終えた姿を動かさずに見せること", () => {
    const before = countBulbs();
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS);
    });

    const after = countBulbs();

    expect([before, after]).toEqual([0, goalBulbCount]);
    expect(animate).not.toHaveBeenCalled();
    expect(isReplayEnabled()).toBe(true);
  });

  test("見せ直しても、始まりの盤面から照らし終えた姿へ動かさずに替えること", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS);
    });
    fireEvent.click(
      screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
    );
    const restarted = countBulbs();
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS);
    });

    const after = countBulbs();

    expect([restarted, after]).toEqual([0, goalBulbCount]);
    expect(animate).not.toHaveBeenCalled();
  });
});
