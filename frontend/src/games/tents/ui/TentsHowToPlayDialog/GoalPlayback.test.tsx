import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalTentCount } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PITCH_INTERVAL_MS } = _private;

const animate = vi.fn((_keyframes?: Keyframe[] | null) => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function countTents(): number {
  return within(getGoal())
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.includes("テント"))
    .length;
}

function isCompleted(): boolean {
  return getGoal().querySelector("[data-completed]") !== null;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** テントを1つ張るたびに描かせるため、まとめて進めずに1つぶんずつ時間を進める。 */
function playUntilCelebration(): void {
  act(() => {
    vi.advanceTimersByTime(GOAL_START_HOLD_MS);
  });
  for (let pitched = 1; pitched <= goalTentCount; pitched += 1) {
    act(() => {
      vi.advanceTimersByTime(GOAL_PITCH_INTERVAL_MS);
    });
  }
}

function countPitchAnimations(): number {
  return animate.mock.contexts.filter((element) =>
    (element as Element).matches(
      '[data-pitched] > svg [data-tent-part="cloth"]',
    ),
  ).length;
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

  test("何も置いていない盤面から始め、見せ直すボタンを押せないこと", () => {
    const tents = countTents();

    expect(tents).toBe(0);
    expect(getReplayButton().disabled).toBe(true);
  });

  test("間を置いてテントを1つずつ張っていくこと", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PITCH_INTERVAL_MS);
    });

    const tents = countTents();

    expect(tents).toBe(2);
  });

  test("盤面を押すと、張る動きを流さずに全部張った完成の姿まで飛ばし、見せ直すボタンを押せるようにすること", () => {
    fireEvent.click(screen.getByLabelText("全部張った姿まで飛ばす"));

    const tents = countTents();

    expect(tents).toBe(goalTentCount);
    expect(isCompleted()).toBe(true);
    expect(animate).not.toHaveBeenCalled();
    expect(getReplayButton().disabled).toBe(false);
  });

  test("張ったテントごとに、張る動きを一度だけ流すこと", () => {
    playUntilCelebration();

    const pitchAnimations = countPitchAnimations();

    expect(pitchAnimations).toBe(goalTentCount);
  });

  test("完成の演出を終えたら見せ直すボタンを押せるようにし、押すと何も置いていない盤面へ戻ること", async () => {
    playUntilCelebration();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const settled = [countTents(), isCompleted(), getReplayButton().disabled];
    fireEvent.click(getReplayButton());

    const replayed = [countTents(), isCompleted(), getReplayButton().disabled];

    expect(settled).toEqual([goalTentCount, true, false]);
    expect(replayed).toEqual([0, false, true]);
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

  test("始まりの盤面を見せてから、動かさずに一度に完成の姿にすること", () => {
    const before = countTents();
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS);
    });

    const after = countTents();

    expect([before, after]).toEqual([0, goalTentCount]);
    expect(isCompleted()).toBe(true);
    expect(animate).not.toHaveBeenCalled();
    expect(getReplayButton().disabled).toBe(false);
  });
});
