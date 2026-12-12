import { cleanup, render } from "@testing-library/react";

import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("LightUpClearAnimation", () => {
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
        <LightUpClearAnimation active onComplete={onComplete}>
          <span data-clear-bulb-step={0} />
        </LightUpClearAnimation>,
      );

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出に入っていない場合", () => {
    test("完了を通知しないこと", () => {
      render(
        <LightUpClearAnimation active={false} onComplete={onComplete}>
          <span data-clear-bulb-step={0} />
        </LightUpClearAnimation>,
      );

      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
