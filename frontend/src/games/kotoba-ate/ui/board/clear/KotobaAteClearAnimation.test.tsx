import { cleanup, render } from "@testing-library/react";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";

describe("KotobaAteClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onComplete.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(
        <KotobaAteClearAnimation active onComplete={onComplete}>
          <p>盤面</p>
        </KotobaAteClearAnimation>,
      );
    });

    test("答えの表記を読む間を置いてから完了を知らせること", () => {
      const callsBeforeReading = onComplete.mock.calls.length;
      vi.runAllTimers();

      expect(callsBeforeReading).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  test("クリアするまでは完了を知らせないこと", () => {
    render(
      <KotobaAteClearAnimation active={false} onComplete={onComplete}>
        <p>盤面</p>
      </KotobaAteClearAnimation>,
    );
    vi.runAllTimers();

    expect(onComplete).not.toHaveBeenCalled();
  });
});
