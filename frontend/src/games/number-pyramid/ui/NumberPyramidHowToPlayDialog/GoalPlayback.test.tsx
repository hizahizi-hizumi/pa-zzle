import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalFrames } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_ENTER_INTERVAL_MS } = _private;
const lastFrameIndex = goalFrames.length - 1;

let finishClear: () => void;
const animate = vi.fn();

function countNumbers(): number {
  return document.querySelectorAll("[data-pyramid-number]").length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 1コマの描画で次のコマまでの時間を計り始めるので、まとめて進めずに1コマずつ進める。 */
function advanceFrames(count: number): void {
  for (let index = 0; index < count; index += 1) {
    act(() => {
      vi.advanceTimersByTime(
        index === 0 ? GOAL_START_HOLD_MS : GOAL_ENTER_INTERVAL_MS,
      );
    });
  }
}

// 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
function skip(): void {
  fireEvent.click(screen.getByLabelText("埋め終えた姿まで飛ばす"));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const finished = new Promise<void>((resolve) => {
    finishClear = resolve;
  });
  animate.mockReset().mockImplementation(() => ({ cancel: vi.fn(), finished }));
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("間を置いて1マスずつ入れ、最後の1マスで残りも埋めること", () => {
      const counts = [countNumbers()];
      for (let frame = 1; frame <= lastFrameIndex; frame += 1) {
        act(() => {
          vi.advanceTimersByTime(
            frame === 1 ? GOAL_START_HOLD_MS : GOAL_ENTER_INTERVAL_MS,
          );
        });
        counts.push(countNumbers());
      }

      expect(counts).toEqual([4, 5, 6, 7, 10]);
    });

    test("飛ばすと、全部埋まった盤面にして、見せ直せるようにすること", () => {
      skip();

      const count = countNumbers();

      expect(count).toBe(10);
      expect(getReplayButton().disabled).toBe(false);
    });
  });

  describe("最後の1マスまで入れた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
      advanceFrames(lastFrameIndex);
    });

    test("本番のクリア演出を流し、終わるまで見せ直せないこと", () => {
      const lights = document.querySelectorAll("[data-climbing-light]").length;

      expect(lights).toBeGreaterThan(0);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("クリア演出が終わると、見せ直せるようにすること", async () => {
      await act(async () => {
        finishClear();
        await vi.advanceTimersByTimeAsync(10_000);
      });

      expect(getReplayButton().disabled).toBe(false);
    });
  });

  describe("全部埋まった盤面まで飛ばした場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
      skip();
    });

    test("見せ直すと、始まりの盤面に戻ること", () => {
      fireEvent.click(getReplayButton());

      const count = countNumbers();

      expect(count).toBe(4);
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

    test("始まりの盤面の次に、全部埋まった盤面を動かさずに見せること", () => {
      advanceFrames(1);

      const count = countNumbers();

      expect(count).toBe(10);
      expect(animate).not.toHaveBeenCalled();
    });
  });
});
