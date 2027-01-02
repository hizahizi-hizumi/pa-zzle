import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  measureSvgUnitsPerScreenPx,
  playAnimations,
  playRefusalNudge,
  playRejectionShake,
  prefersReducedMotion,
  REFUSAL_NUDGE_MS,
  subscribePrefersReducedMotion,
  waitForAnimations,
} from "@/lib/motion";

const theme = readFileSync(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../styles/globals.css",
  ),
  "utf8",
);

type FakeAnimation = Animation & { finish: () => void };

function createFakeAnimation(): FakeAnimation {
  let resolveFinished: (animation: Animation) => void = () => {};
  let rejectFinished: (reason: unknown) => void = () => {};
  const animation = {
    finished: new Promise<Animation>((resolve, reject) => {
      resolveFinished = resolve;
      rejectFinished = reject;
    }),
    cancel: vi.fn(() => rejectFinished(new DOMException("", "AbortError"))),
    finish: () => resolveFinished(animation as unknown as Animation),
  };
  // ブラウザと同じく、取り消しで拒否される finished を処理済みとして扱う。
  animation.finished.catch(() => {});
  return animation as unknown as FakeAnimation;
}

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced }) as MediaQueryList),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("MOTION_DURATION_MS", () => {
  const cases = Object.entries(MOTION_DURATION_MS);

  test.each(cases)(
    "@theme の --duration-%s と同じ値であること",
    (name, durationMs) => {
      const declaration = `--duration-${name}: ${durationMs}ms;`;

      expect(theme).toContain(declaration);
    },
  );
});

describe("MOTION_EASING", () => {
  const cases = Object.entries(MOTION_EASING);

  test.each(cases)("@theme の --ease-%s と同じ値であること", (name, easing) => {
    const declaration = `--ease-${name}: ${easing};`;

    expect(theme).toContain(declaration);
  });
});

describe("prefersReducedMotion", () => {
  describe.each([
    ["動きを減らす設定", true],
    ["動きを減らさない設定", false],
  ] as const)("%sの場合", (_, reduced) => {
    beforeEach(() => {
      stubReducedMotion(reduced);
    });

    test("設定どおりの値を返すこと", () => {
      const result = prefersReducedMotion();

      expect(result).toBe(reduced);
    });
  });

  describe("matchMedia が無い環境の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", undefined);
    });

    test("動きを減らさない設定として扱うこと", () => {
      const result = prefersReducedMotion();

      expect(result).toBe(false);
    });
  });
});

describe("subscribePrefersReducedMotion", () => {
  describe("設定の変化を知らせる環境の場合", () => {
    let query: EventTarget;
    let onChange: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
      query = new EventTarget();
      onChange = vi.fn<() => void>();
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => query as MediaQueryList),
      );
    });

    test("設定が変わるたびに知らせ、購読をやめたあとは知らせないこと", () => {
      const unsubscribe = subscribePrefersReducedMotion(onChange);
      query.dispatchEvent(new Event("change"));
      unsubscribe();
      query.dispatchEvent(new Event("change"));

      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("matchMedia が無い環境の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", undefined);
    });

    test("何もせずに購読をやめる関数を返すこと", () => {
      const unsubscribe = subscribePrefersReducedMotion(vi.fn<() => void>());

      expect(unsubscribe).not.toThrow();
    });
  });
});

describe("waitForAnimations", () => {
  let animations: FakeAnimation[];
  let onFinished: ReturnType<typeof vi.fn<() => void>>;
  let stopWaiting: () => void;

  beforeEach(() => {
    animations = [createFakeAnimation(), createFakeAnimation()];
    onFinished = vi.fn<() => void>();
    stopWaiting = waitForAnimations(animations, onFinished);
  });

  test("すべての Animation が終わってから一度だけ通知すること", async () => {
    animations[0]?.finish();
    await flushPromises();
    const calledBeforeAll = onFinished.mock.calls.length;
    animations[1]?.finish();
    await flushPromises();
    const calledAfterAll = onFinished.mock.calls.length;

    expect([calledBeforeAll, calledAfterAll]).toEqual([0, 1]);
  });

  test("待つのをやめた後は通知しないこと", async () => {
    stopWaiting();
    for (const animation of animations) {
      animation.finish();
    }
    await flushPromises();

    expect(onFinished).not.toHaveBeenCalled();
  });

  test("Animation が取り消された後は通知しないこと", async () => {
    animations[0]?.cancel();
    animations[1]?.finish();
    await flushPromises();

    expect(onFinished).not.toHaveBeenCalled();
  });
});

describe("playAnimations", () => {
  const holdMs = 240;
  const durationMs = 1_760;
  const reducedMotionHoldMs = 700;
  const unanimatedHoldMs = 900;
  let animation: FakeAnimation;
  let animate: ReturnType<typeof vi.fn<() => readonly Animation[]>>;
  let onFinished: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    animation = createFakeAnimation();
    onFinished = vi.fn<() => void>();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      stubReducedMotion(true);
      animate = vi.fn(() => [animation]);
    });

    test("演出せずに、ゲームが渡した時間だけ止まった姿を見せてから一度だけ通知すること", async () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs,
        unanimatedHoldMs,
        onFinished,
      });
      await vi.advanceTimersByTimeAsync(reducedMotionHoldMs - 1);
      const calledBeforeHold = onFinished.mock.calls.length;
      await vi.advanceTimersByTimeAsync(1);
      const calledAfterHold = onFinished.mock.calls.length;

      expect([
        animate.mock.calls.length,
        calledBeforeHold,
        calledAfterHold,
      ]).toEqual([0, 0, 1]);
    });

    test("見せておく時間が0ならすぐ通知すること", () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs: 0,
        unanimatedHoldMs,
        onFinished,
      });

      expect(onFinished).toHaveBeenCalledOnce();
    });

    describe("取り消した場合", () => {
      beforeEach(() => {
        const cancel = playAnimations({
          animate,
          completion: { type: "after-animations", holdMs },
          reducedMotionHoldMs,
          unanimatedHoldMs,
          onFinished,
        });
        cancel();
      });

      test("見せておく時間が経っても通知しないこと", async () => {
        await vi.advanceTimersByTimeAsync(reducedMotionHoldMs);

        expect(onFinished).not.toHaveBeenCalled();
      });
    });
  });

  describe("動かせる要素が無い場合", () => {
    beforeEach(() => {
      stubReducedMotion(false);
      animate = vi.fn(() => []);
    });

    test("ゲームが渡した時間が経ってから一度だけ通知すること", async () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs,
        unanimatedHoldMs,
        onFinished,
      });
      await vi.advanceTimersByTimeAsync(unanimatedHoldMs - 1);
      const calledBeforeHold = onFinished.mock.calls.length;
      await vi.advanceTimersByTimeAsync(1);
      const calledAfterHold = onFinished.mock.calls.length;

      expect([calledBeforeHold, calledAfterHold]).toEqual([0, 1]);
    });

    test("待つ時間が0ならすぐ通知すること", () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs,
        unanimatedHoldMs: 0,
        onFinished,
      });

      expect(onFinished).toHaveBeenCalledOnce();
    });
  });

  describe("演出が終わってから完了する場合", () => {
    beforeEach(() => {
      stubReducedMotion(false);
      animate = vi.fn(() => [animation]);
    });

    test("演出が終わって見せておく時間が経ってから一度だけ通知すること", async () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs,
        unanimatedHoldMs,
        onFinished,
      });
      animation.finish();
      await vi.advanceTimersByTimeAsync(holdMs - 1);
      const calledBeforeHold = onFinished.mock.calls.length;
      await vi.advanceTimersByTimeAsync(1);
      const calledAfterHold = onFinished.mock.calls.length;

      expect([calledBeforeHold, calledAfterHold]).toEqual([0, 1]);
    });

    test("演出が終わるまでは通知しないこと", async () => {
      playAnimations({
        animate,
        completion: { type: "after-animations", holdMs },
        reducedMotionHoldMs,
        unanimatedHoldMs,
        onFinished,
      });
      await vi.advanceTimersByTimeAsync(durationMs);

      expect(onFinished).not.toHaveBeenCalled();
    });

    describe("取り消した場合", () => {
      beforeEach(async () => {
        const cancel = playAnimations({
          animate,
          completion: { type: "after-animations", holdMs },
          reducedMotionHoldMs,
          unanimatedHoldMs,
          onFinished,
        });
        animation.finish();
        await vi.advanceTimersByTimeAsync(0);
        cancel();
      });

      test("見せておく時間が経っても通知しないこと", async () => {
        await vi.advanceTimersByTimeAsync(holdMs);

        expect(onFinished).not.toHaveBeenCalled();
      });

      test("演出を止めること", () => {
        const cancelled = animation.cancel;

        expect(cancelled).toHaveBeenCalledOnce();
      });
    });
  });

  describe("始めてから決まった時間で完了する場合", () => {
    beforeEach(() => {
      stubReducedMotion(false);
      animate = vi.fn(() => [animation]);
    });

    test("演出の終わりによらず、ゲームが渡した時間が経ってから一度だけ通知すること", async () => {
      playAnimations({
        animate,
        completion: { type: "after-duration", durationMs },
        reducedMotionHoldMs,
        unanimatedHoldMs,
        onFinished,
      });
      animation.finish();
      await vi.advanceTimersByTimeAsync(durationMs - 1);
      const calledBeforeDuration = onFinished.mock.calls.length;
      await vi.advanceTimersByTimeAsync(1);
      const calledAfterDuration = onFinished.mock.calls.length;

      expect([calledBeforeDuration, calledAfterDuration]).toEqual([0, 1]);
    });

    describe("取り消した場合", () => {
      beforeEach(() => {
        const cancel = playAnimations({
          animate,
          completion: { type: "after-duration", durationMs },
          reducedMotionHoldMs,
          unanimatedHoldMs,
          onFinished,
        });
        cancel();
      });

      test("時間が経っても通知しないこと", async () => {
        await vi.advanceTimersByTimeAsync(durationMs);

        expect(onFinished).not.toHaveBeenCalled();
      });

      test("演出を止めること", () => {
        const cancelled = animation.cancel;

        expect(cancelled).toHaveBeenCalledOnce();
      });
    });
  });
});

describe("playRejectionShake", () => {
  const keyframes: Keyframe[] = [
    { transform: "translateX(0)" },
    { transform: "translateX(4px)" },
    { transform: "translateX(0)" },
  ];
  const timing = { durationMs: 220, easing: "ease-out" };
  let element: HTMLElement;
  let animate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    element = document.createElement("div");
    animate = vi.fn();
    element.animate = animate as unknown as HTMLElement["animate"];
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      stubReducedMotion(true);
    });

    test("揺らさず、止める動きが無いと返すこと", () => {
      const animation = playRejectionShake(element, keyframes, timing);

      expect(animate).not.toHaveBeenCalled();
      expect(animation).toBeNull();
    });
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      stubReducedMotion(false);
    });

    test("ゲームが渡した揺れ方・長さ・緩急で揺らすこと", () => {
      playRejectionShake(element, keyframes, timing);

      expect(animate).toHaveBeenCalledWith(keyframes, {
        duration: 220,
        easing: "ease-out",
      });
    });

    test("途中で止められるよう、揺れの動きを返すこと", () => {
      const played = { cancel: vi.fn() };
      animate.mockReturnValue(played);

      const animation = playRejectionShake(element, keyframes, timing);

      expect(animation).toBe(played);
    });

    test("揺れの開始遅延を指定できること", () => {
      playRejectionShake(element, keyframes, { ...timing, delayMs: 180 });

      expect(animate).toHaveBeenCalledWith(keyframes, {
        duration: 220,
        easing: "ease-out",
        delay: 180,
      });
    });
  });
});

describe("measureSvgUnitsPerScreenPx", () => {
  describe("画面の 1px が図の座標で 0.02 になる図の図形の場合", () => {
    let shape: Element;

    beforeEach(() => {
      const figure = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      figure.getScreenCTM = () => ({ a: 50, b: 0 }) as DOMMatrix;
      shape = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      figure.append(shape);
    });

    test("図の座標での長さを返すこと", () => {
      const units = measureSvgUnitsPerScreenPx(shape);

      expect(units).toBe(0.02);
    });
  });

  describe("描かれていない図の図形の場合", () => {
    let shape: Element;

    beforeEach(() => {
      const figure = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      figure.getScreenCTM = () => null;
      shape = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      figure.append(shape);
    });

    test("動かさない長さを返すこと", () => {
      const units = measureSvgUnitsPerScreenPx(shape);

      expect(units).toBe(0);
    });
  });

  describe("HTML の要素の場合", () => {
    let element: HTMLElement;

    beforeEach(() => {
      element = document.createElement("span");
      document.createElement("div").append(element);
    });

    test("画面の px のままの長さを返すこと", () => {
      const units = measureSvgUnitsPerScreenPx(element);

      expect(units).toBe(1);
    });
  });
});

describe("playRefusalNudge", () => {
  const timing = { duration: REFUSAL_NUDGE_MS };
  let element: HTMLElement;
  let animate: ReturnType<typeof vi.fn>;

  function readTranslates(): string[] {
    const [keyframes] = animate.mock.calls[0] as [Keyframe[]];
    return keyframes.map(({ translate }) => String(translate));
  }

  beforeEach(() => {
    element = document.createElement("div");
    animate = vi.fn();
    element.animate = animate as unknown as HTMLElement["animate"];
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      stubReducedMotion(true);
    });

    test("寄せずに、止める動きが無いと返すこと", () => {
      const animation = playRefusalNudge(element, { toward: { x: 1, y: 0 } });

      expect(animate).not.toHaveBeenCalled();
      expect(animation).toBeNull();
    });
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      stubReducedMotion(false);
    });

    test("1回だけ寄せて元の所へ戻すこと", () => {
      playRefusalNudge(element, { toward: { x: 1, y: 0 } });

      expect(readTranslates()).toEqual(["0px 0px", "5px 0px", "0px 0px"]);
      expect(animate).toHaveBeenCalledWith(expect.anything(), timing);
    });

    test("進もうとした向きへ寄せること", () => {
      playRefusalNudge(element, { toward: { x: 0, y: -1 } });

      expect(readTranslates()[1]).toBe("0px -5px");
    });

    test("画面の 1px に当たる図の長さで、寄せる幅を決めること", () => {
      playRefusalNudge(element, {
        toward: { x: 1, y: 0 },
        unitsPerScreenPx: 0.5,
      });

      expect(readTranslates()[1]).toBe("2.5px 0px");
    });

    test("途中で止められるよう、動きを返すこと", () => {
      const played = { cancel: vi.fn() };
      animate.mockReturnValue(played);

      const animation = playRefusalNudge(element, { toward: { x: 1, y: 0 } });

      expect(animation).toBe(played);
    });
  });
});
