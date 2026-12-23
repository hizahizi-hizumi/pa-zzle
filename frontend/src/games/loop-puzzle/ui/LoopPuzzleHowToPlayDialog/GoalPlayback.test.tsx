import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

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

/** 引いた線の数。線の端の点を2度数える。 */
function countLines(): number {
  const marks = Array.from(document.querySelectorAll("[data-dot]"), (dot) =>
    Array.from(dot.textContent?.matchAll(/に線/g) ?? []),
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

  test("何も引いていない盤面から始め、間を置いて線を1本ずつ引いていくこと", async () => {
    const before = countLines();
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS);

    const after = countLines();

    expect([before, after]).toEqual([0, 2]);
  });

  test("輪を引き終えてクリア演出を見せたら、見せ直せること", async () => {
    await passTime(GOAL_START_HOLD_MS + GOAL_LINE_INTERVAL_MS * goalLineCount);
    await act(() => vi.runAllTimersAsync());

    const lines = countLines();
    const replayable = !getReplayButton().disabled;

    expect(lines).toBe(goalLineCount);
    expect(replayable).toBe(true);
  });

  test("飛ばすと輪ができた姿にし、見せ直すと何も引いていない盤面へ戻すこと", () => {
    // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
    fireEvent.click(screen.getByLabelText("輪ができた姿まで飛ばす"));
    const skipped = countLines();
    fireEvent.click(getReplayButton());

    const restarted = countLines();

    expect([skipped, restarted]).toEqual([goalLineCount, 0]);
  });
});

describe("GoalPlayback を動きを減らす設定で開いた場合", () => {
  test("始まりの盤面を見せてから、輪ができた姿へ1度に替えること", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    render(<GoalPlayback />);
    const before = countLines();
    await passTime(GOAL_START_HOLD_MS);

    const after = countLines();

    expect([before, after]).toEqual([0, goalLineCount]);
  });
});
