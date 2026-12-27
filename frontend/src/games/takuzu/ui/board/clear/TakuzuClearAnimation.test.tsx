import { cleanup, render } from "@testing-library/react";

import { CLEAR_WAVE_STAGGER_MS } from "@/games/takuzu/ui/board/clear/clear-wave-timing";
import { TakuzuClearAnimation } from "@/games/takuzu/ui/board/clear/TakuzuClearAnimation";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TakuzuClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
    });

    test("完成演出を待たずに完了を通知すること", () => {
      render(
        <TakuzuClearAnimation active cleared size={4} onComplete={onComplete}>
          <button type="button" />
        </TakuzuClearAnimation>,
      );

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("数字が埋まった盤で演出に入った場合", () => {
    const animate = vi.fn(
      (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({
        finished: new Promise(() => {}),
        cancel() {},
      }),
    );

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate as unknown as Element["animate"];
      render(
        <TakuzuClearAnimation active cleared size={2} onComplete={onComplete}>
          <span data-takuzu-digit="" />
          <span data-takuzu-digit="" />
          <span data-takuzu-digit="" />
          <span data-takuzu-digit="" />
        </TakuzuClearAnimation>,
      );
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("左の列の数字から順に動かすこと", () => {
      const delays = animate.mock.calls.map(([, { delay }]) => delay);

      expect(delays).toEqual([
        0,
        CLEAR_WAVE_STAGGER_MS,
        0,
        CLEAR_WAVE_STAGGER_MS,
      ]);
    });
  });

  describe("完成演出に入っていない場合", () => {
    test("完了を通知しないこと", () => {
      render(
        <TakuzuClearAnimation
          active={false}
          cleared={false}
          size={4}
          onComplete={onComplete}
        >
          <button type="button" />
        </TakuzuClearAnimation>,
      );

      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
