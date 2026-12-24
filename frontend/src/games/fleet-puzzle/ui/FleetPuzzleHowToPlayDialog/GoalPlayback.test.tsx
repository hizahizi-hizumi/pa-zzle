import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  _private,
  GoalPlayback,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/GoalPlayback";
import { goalShipCells } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/goal-playback";

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;
const goalCellCount = goalShipCells.length;

const animate = vi.fn((_keyframes?: Keyframe[] | null) => ({
  cancel: vi.fn(),
  finished: Promise.resolve(),
}));

/** 最初から見えている船を除いた、置いた船のマスの数。 */
function countPlacedCells(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .map((cell) => cell.getAttribute("aria-label") ?? "")
    .filter((name) => name.includes("船") && !name.includes("最初から")).length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 船のマスを1つ置くたびに描かせるため、まとめて進めずに1つぶんずつ時間を進める。 */
function playUntilCelebration() {
  act(() => {
    vi.advanceTimersByTime(GOAL_START_HOLD_MS);
  });
  for (let placed = 1; placed <= goalCellCount; placed += 1) {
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

  test("最初から見えているマスだけの盤面から始めること", () => {
    const placed = countPlacedCells();

    expect(placed).toBe(0);
  });

  test("間を置いて船のマスを1つずつ置いていくこと", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PLACE_INTERVAL_MS);
    });

    const placed = countPlacedCells();

    expect(placed).toBe(2);
  });

  test("置いたマスごとに、波紋を一度だけ流すこと", () => {
    playUntilCelebration();

    const ripples = animate.mock.contexts.filter((element) =>
      (element as Element).matches('[data-motion="ripple"]'),
    );

    expect(ripples).toHaveLength(goalCellCount);
  });

  test("飛ばすと、全部見つけた姿にして見せ直すボタンを出すこと", () => {
    // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
    fireEvent.click(screen.getByLabelText("全部見つけた姿まで飛ばす"));

    const placed = countPlacedCells();

    expect(placed).toBe(goalCellCount);
    expect(getReplayButton().disabled).toBe(false);
  });

  test("完成演出を終えたら見せ直すボタンを出し、押すと始まりの盤面から見せ直すこと", async () => {
    playUntilCelebration();
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    const replayable = !getReplayButton().disabled;
    fireEvent.click(getReplayButton());

    const placed = countPlacedCells();

    expect(replayable).toBe(true);
    expect(placed).toBe(0);
  });
});

describe("GoalPlayback を動きを減らす設定で開いた場合", () => {
  test("始まりの盤面を見せてから、全部見つけた姿を動かさずに見せること", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    render(<GoalPlayback />);
    const before = countPlacedCells();
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS);
    });

    const after = countPlacedCells();

    expect([before, after]).toEqual([0, goalCellCount]);
    expect(animate).not.toHaveBeenCalled();
    expect(getReplayButton().disabled).toBe(false);
  });
});
