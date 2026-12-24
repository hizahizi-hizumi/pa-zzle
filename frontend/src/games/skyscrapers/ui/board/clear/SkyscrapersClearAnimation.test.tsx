import { act, cleanup, render } from "@testing-library/react";

import { BuildingBlock } from "@/games/skyscrapers/ui/board/BuildingBlock";
import {
  _private,
  getClearFinishOffsetMs,
  getClearFloorOffsetMs,
  SkyscrapersClearAnimation,
} from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("SkyscrapersClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
  });

  describe("動きを減らす設定の場合", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(
        <SkyscrapersClearAnimation
          active
          floorCount={3}
          onComplete={onComplete}
        >
          <span data-clear-part="floor" data-clear-step={0} />
        </SkyscrapersClearAnimation>,
      );
    });

    test("動きを当てないこと", () => {
      const called = animate.mock.calls.length;

      expect(called).toBe(0);
    });

    test("明かりのともった街を見せている間は、完了を通知しないこと", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("明かりのともった街を見せてから、完了を通知すること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS);
      });

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("いちばん高いビルが3階の街の、2階建てのビルの場合", () => {
    const started: { part: string | null; delay: number | undefined }[] = [];

    beforeEach(() => {
      started.length = 0;
      Element.prototype.animate = function animate(
        this: Element,
        _keyframes,
        options,
      ) {
        started.push({
          part: this.getAttribute("data-clear-part"),
          delay: typeof options === "object" ? options.delay : undefined,
        });
        return { cancel: vi.fn() } as unknown as Animation;
      };
    });

    test("下の階から順にともし、屋上を仕上げの和音と同じ瞬間にともすこと", () => {
      render(
        <SkyscrapersClearAnimation
          active
          floorCount={3}
          onComplete={onComplete}
        >
          <svg aria-hidden="true">
            <BuildingBlock size={3} height={2} light="completed" />
          </svg>
        </SkyscrapersClearAnimation>,
      );
      const animations = started;

      expect(animations).toEqual([
        // 壁
        { part: "floor", delay: getClearFloorOffsetMs(0) },
        { part: "floor", delay: getClearFloorOffsetMs(1) },
        // 窓
        { part: "floor", delay: getClearFloorOffsetMs(0) },
        { part: "floor", delay: getClearFloorOffsetMs(1) },
        { part: "roof", delay: getClearFinishOffsetMs(3) },
      ]);
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      render(
        <SkyscrapersClearAnimation
          active={false}
          floorCount={3}
          onComplete={onComplete}
        >
          <span data-clear-part="floor" data-clear-step={0} />
        </SkyscrapersClearAnimation>,
      );
    });

    test("完了を通知しないこと", () => {
      const called = onComplete.mock.calls.length;

      expect(called).toBe(0);
    });
  });
});
