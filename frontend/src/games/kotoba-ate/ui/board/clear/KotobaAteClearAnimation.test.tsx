import { cleanup, render } from "@testing-library/react";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";

const onComplete = vi.fn();

function renderAnimation(active: boolean): void {
  render(
    <KotobaAteClearAnimation
      active={active}
      startDelayMs={0}
      onComplete={onComplete}
    >
      <p>盤面</p>
    </KotobaAteClearAnimation>,
  );
}

describe("KotobaAteClearAnimation", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );
    onComplete.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らす設定でクリアした場合", () => {
    beforeEach(() => {
      renderAnimation(true);
    });

    test("答えの表記を読む間を置いてから完了を知らせること", () => {
      const callsBeforeReading = onComplete.mock.calls.length;
      vi.runAllTimers();

      expect(callsBeforeReading).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("まだクリアしていない場合", () => {
    beforeEach(() => {
      renderAnimation(false);
    });

    test("完了を知らせないこと", () => {
      vi.runAllTimers();

      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
