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
import {
  PIPE_TURN_MS,
  WATER_FLOW_MS,
} from "@/games/pipe-puzzle/ui/board/pipe-timing";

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
  const onSkip = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  let animations: { finish: ReturnType<typeof vi.fn<() => void>> }[];

  function renderAnimation(solved: boolean) {
    render(
      <PipePuzzleClearAnimation
        solved={solved}
        clearing={solved}
        board={board}
        turns={turns}
        onSkip={onSkip}
        onComplete={onComplete}
      >
        <span>盤面</span>
      </PipePuzzleClearAnimation>,
    );
  }

  function listFlows() {
    return animate.mock.contexts.map((line, call) => {
      const { delay, duration } = animate.mock.calls[
        call
      ]![1] as KeyframeAnimationOptions;
      return {
        start: (line as Element).getAttribute("d")?.split("L")[0],
        startedAt: Number(delay) - PIPE_TURN_MS,
        duration: Number(duration),
      };
    });
  }

  beforeEach(() => {
    onComplete.mockClear();
    onSkip.mockClear();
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

  test("完成したら、水の出る所から流し、分かれ道に着いたときに枝へ流して、いちばん遠い行き止まりで終えること", () => {
    renderAnimation(true);

    const [toRight, toLeft, toNeighbor] = listFlows();

    expect(toRight).toMatchObject({ start: "M1.5 1.5", startedAt: 0 });
    // 分かれ道は、2マス先の行き止まりまでの道の、真ん中にある。
    expect(toLeft).toEqual({
      start: "M1.5 0.5",
      startedAt: expect.closeTo(toRight!.duration / 2),
      duration: expect.closeTo(WATER_FLOW_MS - toRight!.duration / 2),
    });
    expect(toNeighbor).toMatchObject({ start: "M1.5 1.5", startedAt: 0 });
  });

  const skipCases = [
    ["始まった直後に押した手では、飛ばさない", SKIP_GUARD_MS - 1, 0],
    ["しばらく流れてから押すと、最後まで飛ばす", SKIP_GUARD_MS, 1],
  ] as const;

  test.each(skipCases)("%sこと", (_, elapsedMs, expected) => {
    renderAnimation(true);
    vi.advanceTimersByTime(elapsedMs);
    const skipButton = screen.getByRole("button", { name: "演出を飛ばす" });
    fireEvent.pointerDown(skipButton);
    fireEvent.click(skipButton, { detail: 1 });

    const finishCounts = animations.map(
      ({ finish }) => finish.mock.calls.length,
    );

    expect(finishCounts).toEqual([expected, expected, expected]);
    expect(onSkip).toHaveBeenCalledTimes(expected);
  });

  test("盤のほかの所で押し始めた指の click では、飛ばさないこと", () => {
    renderAnimation(true);
    vi.advanceTimersByTime(SKIP_GUARD_MS);
    fireEvent.click(screen.getByRole("button", { name: "演出を飛ばす" }), {
      detail: 1,
    });

    expect(onSkip).not.toHaveBeenCalled();
  });

  test("完成していなければ、線を描かず完了も知らせないこと", () => {
    renderAnimation(false);

    const lines = document.querySelectorAll("[data-water-flow] path");
    const skipButton = screen.queryByRole("button", { name: "演出を飛ばす" });

    expect(lines).toHaveLength(0);
    expect(skipButton).toBeNull();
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
        "[data-water-flow] path[stroke-dasharray]",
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
