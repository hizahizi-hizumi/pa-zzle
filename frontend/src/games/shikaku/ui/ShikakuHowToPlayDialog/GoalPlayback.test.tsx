import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalRectangles } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_CUT_INTERVAL_MS } = _private;
const goalCount = goalRectangles.length;

const animate = vi.fn((_keyframes?: Keyframe[] | null) => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

function countWrapped(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll('[data-piece="wrapped"]').length;
}

function isBoxed(): boolean {
  return document.querySelector('[data-clear-part="box"]') !== null;
}

function isReplayEnabled(): boolean {
  return !screen.getByLabelText<HTMLButtonElement>("始まりの盤面から見せ直す")
    .disabled;
}

function advance(durationMs: number) {
  act(() => {
    vi.advanceTimersByTime(durationMs);
  });
}

/** 四角を1つ切るたびに描かせるため、まとめて進めずに1つぶんずつ時間を進める。 */
function playUntilCelebration() {
  advance(GOAL_START_HOLD_MS);
  for (let cut = 1; cut < goalCount; cut += 1) {
    advance(GOAL_CUT_INTERVAL_MS);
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

  test("何も切っていない盤面から始め、間を置いて四角を1つずつ切っていくこと", () => {
    const before = countWrapped();
    advance(GOAL_START_HOLD_MS + GOAL_CUT_INTERVAL_MS);

    const after = countWrapped();

    expect([before, after]).toEqual([0, 2]);
  });

  test("切った四角ごとに、包む動きを一度だけ流し、最後は箱に詰めること", () => {
    playUntilCelebration();

    const wrappings = animate.mock.calls.filter(
      ([keyframes]) => keyframes?.[0]?.clipPath !== undefined,
    );

    expect(wrappings).toHaveLength(goalCount);
    expect(countWrapped()).toBe(goalCount);
    expect(isBoxed()).toBe(true);
  });

  test("飛ばすと、動かさずに切り分け終えた姿にして、見せ直せるようにすること", () => {
    fireEvent.click(screen.getByLabelText("切り分け終えた姿まで飛ばす"));

    const wrapped = countWrapped();

    expect(wrapped).toBe(goalCount);
    expect(isBoxed()).toBe(true);
    expect(isReplayEnabled()).toBe(true);
    expect(animate).not.toHaveBeenCalled();
  });

  test("クリア演出を終えてから見せ直すと、何も切っていない盤面に戻すこと", async () => {
    playUntilCelebration();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const replayable = isReplayEnabled();
    fireEvent.click(screen.getByLabelText("始まりの盤面から見せ直す"));

    const wrapped = countWrapped();

    expect(replayable).toBe(true);
    expect(wrapped).toBe(0);
    expect(isBoxed()).toBe(false);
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

  test("始まりの盤面を見せてから、切り分け終えた姿を動かさずに見せること", () => {
    const before = countWrapped();
    advance(GOAL_START_HOLD_MS);

    const after = countWrapped();

    expect([before, after]).toEqual([0, goalCount]);
    expect(animate).not.toHaveBeenCalled();
    expect(isReplayEnabled()).toBe(true);
  });
});
