import { act, cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { REDUCED_MOTION_CLEAR_HOLD_MS } from "@/games/play-motion";
import { useShuttleParkingClearAnimation } from "@/games/shuttle-parking/ui/board/use-clear-animation";

type ClearingSceneProps = { active: boolean; onComplete: () => void };

function ClearingScene({ active, onComplete }: ClearingSceneProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  useShuttleParkingClearAnimation(sceneRef, active, onComplete);
  return (
    <div ref={sceneRef}>
      <span data-clear="vanish" />
      <span data-clear="vanish" />
      <span data-clear="appear" />
      <span data-clear-wall="" />
      <span />
    </div>
  );
}

describe("useShuttleParkingClearAnimation", () => {
  const onComplete = vi.fn();
  const cancel = vi.fn();
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({
      cancel,
      finished: new Promise(() => {}),
    }),
  );

  beforeEach(() => {
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "animate");
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe("最後の車の出発を見せ終えた場合", () => {
    beforeEach(() => {
      render(<ClearingScene active onComplete={onComplete} />);
    });

    test("枠の線と操作を消し、人を現し、壁を消すのを、同じ時間割で1回ずつ行うこと", () => {
      const changes = animate.mock.calls.map(([keyframes]) => keyframes);
      const timings = new Set(
        animate.mock.calls.map(([, timing]) => JSON.stringify(timing)),
      );

      expect(changes).toEqual([
        [{ opacity: 1 }, { opacity: 0 }],
        [{ opacity: 1 }, { opacity: 0 }],
        [{ opacity: 0 }, { opacity: 1 }],
        [
          { borderColor: "var(--play-line-color)" },
          { borderColor: "transparent" },
        ],
      ]);
      expect(timings.size).toBe(1);
    });

    test("途中で画面を離れると、すべての動きを止めること", () => {
      cleanup();

      expect(cancel).toHaveBeenCalledTimes(4);
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  describe("最後の車の出発を見せ終えていない場合", () => {
    test("何も動かさず、完了を知らせないこと", () => {
      render(<ClearingScene active={false} onComplete={onComplete} />);

      expect(animate).not.toHaveBeenCalled();
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
    });

    test("動かさずに、完成した盤面を見せてから完了を知らせること", () => {
      render(<ClearingScene active onComplete={onComplete} />);
      act(() => vi.advanceTimersByTime(REDUCED_MOTION_CLEAR_HOLD_MS - 1));
      const completedEarly = onComplete.mock.calls.length;
      act(() => vi.advanceTimersByTime(1));

      expect(animate).not.toHaveBeenCalled();
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });
});
