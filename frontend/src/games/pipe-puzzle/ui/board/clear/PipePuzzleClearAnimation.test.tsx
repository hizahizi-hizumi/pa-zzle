import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  _private,
  PipePuzzleClearAnimation,
} from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS, SKIP_GUARD_MS } = _private;
const { board, turns } = parsePipePuzzleGrid(["┌┬╴", "╵└╴"]);

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PipePuzzleClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  let animations: { finish: ReturnType<typeof vi.fn<() => void>> }[];

  function renderAnimation(solved: boolean) {
    render(
      <PipePuzzleClearAnimation
        solved={solved}
        clearing={solved}
        board={board}
        turns={turns}
        onComplete={onComplete}
      >
        <span>盤面</span>
      </PipePuzzleClearAnimation>,
    );
  }

  function listFlows() {
    return animate.mock.contexts.map((line, call) => ({
      path: (line as Element).getAttribute("d"),
      duration: (
        animate.mock.calls[call]?.[1] as KeyframeAnimationOptions | undefined
      )?.duration,
    }));
  }

  beforeEach(() => {
    onComplete.mockClear();
    animations = [];
    animate = vi.fn<Element["animate"]>(() => {
      const animation = {
        cancel: vi.fn(),
        finish: vi.fn<() => void>(),
        finished: new Promise(() => {}),
      };
      animations.push(animation);
      return animation as unknown as Animation;
    });
    Element.prototype.animate = animate;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  });

  test("完成したら、水の出る所から行き止まりまでの線を、どれも同じ速さで流すこと", () => {
    renderAnimation(true);

    const flows = listFlows();
    const [toRight, toLeft, toNeighbor] = flows.map(({ duration }) =>
      Number(duration),
    );

    expect(flows.map(({ path }) => path?.split("L")[0])).toEqual([
      "M1.5 1.5",
      "M1.5 1.5",
      "M1.5 1.5",
    ]);
    // 曲がりを通る3マスの道は、直角に曲がる2マスの道より長く、隣までの1マスの道はその半分になる。
    expect(toRight! / toNeighbor!).toBeCloseTo(2);
    expect(toLeft).toBeGreaterThan(toRight!);
  });

  const skipCases = [
    ["始まった直後に押した手では、飛ばさない", SKIP_GUARD_MS - 1, 0],
    ["しばらく流れてから押すと、最後まで飛ばす", SKIP_GUARD_MS, 1],
  ] as const;

  test.each(skipCases)("%sこと", (_, elapsedMs, expected) => {
    renderAnimation(true);
    vi.advanceTimersByTime(elapsedMs);
    fireEvent.pointerDown(screen.getByText("盤面"));

    const finishCounts = animations.map(
      ({ finish }) => finish.mock.calls.length,
    );

    expect(finishCounts).toEqual([expected, expected, expected]);
  });

  test("完成していなければ、線を描かず完了も知らせないこと", () => {
    renderAnimation(false);

    const lines = document.querySelectorAll("[data-water-flow] path");

    expect(lines).toHaveLength(0);
    expect(animate).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderAnimation(true);
    });

    test("動かさずに、流れきった線を見せてから完了を知らせること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });
      const lineCount = document.querySelectorAll(
        "[data-water-flow] path",
      ).length;
      const completedEarly = onComplete.mock.calls.length;
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(animate).not.toHaveBeenCalled();
      expect(lineCount).toBe(3);
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });
});
