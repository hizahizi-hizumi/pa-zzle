import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { _private as roomMotion } from "@/games/shikaku/ui/board/ShikakuBoard/room-motion";
import { goalRectangles } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_DRAW_INTERVAL_MS } = _private;
const { FURNISHING_START } = roomMotion;
const goalCount = goalRectangles.length;

const animate = vi.fn((_keyframes?: Keyframe[] | null) => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

function countRooms(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll('[data-piece="room"]').length;
}

function isHoused(): boolean {
  return document.querySelector('[data-clear-part="outer-wall"]') !== null;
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

/** 四角を1つ引くたびに描かせるため、まとめて進めずに1つぶんずつ時間を進める。 */
function playUntilCelebration() {
  advance(GOAL_START_HOLD_MS);
  for (let drawn = 1; drawn < goalCount; drawn += 1) {
    advance(GOAL_DRAW_INTERVAL_MS);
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

  test("何も引いていない盤面から始め、間を置いて四角を1つずつ引いていくこと", () => {
    const before = countRooms();
    advance(GOAL_START_HOLD_MS + GOAL_DRAW_INTERVAL_MS);

    const after = countRooms();

    expect([before, after]).toEqual([0, 2]);
  });

  test("引いた四角ごとに、家具を置く動きを一度だけ流し、最後は外の壁で囲むこと", () => {
    playUntilCelebration();

    const furnishings = animate.mock.calls.filter(
      ([keyframes]) => keyframes?.[0]?.transform === FURNISHING_START,
    );

    expect(furnishings).toHaveLength(goalCount);
    expect(countRooms()).toBe(goalCount);
    expect(isHoused()).toBe(true);
  });

  test("飛ばすと、動かさずに切り分け終えた姿にして、見せ直せるようにすること", () => {
    fireEvent.click(screen.getByLabelText("切り分け終えた姿まで飛ばす"));

    const rooms = countRooms();

    expect(rooms).toBe(goalCount);
    expect(isHoused()).toBe(true);
    expect(isReplayEnabled()).toBe(true);
    expect(animate).not.toHaveBeenCalled();
  });

  test("クリア演出を終えてから見せ直すと、何も引いていない盤面に戻すこと", async () => {
    playUntilCelebration();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const replayable = isReplayEnabled();
    fireEvent.click(screen.getByLabelText("始まりの盤面から見せ直す"));

    const rooms = countRooms();

    expect(replayable).toBe(true);
    expect(rooms).toBe(0);
    expect(isHoused()).toBe(false);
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
    const before = countRooms();
    advance(GOAL_START_HOLD_MS);

    const after = countRooms();

    expect([before, after]).toEqual([0, goalCount]);
    expect(animate).not.toHaveBeenCalled();
    expect(isReplayEnabled()).toBe(true);
  });
});
