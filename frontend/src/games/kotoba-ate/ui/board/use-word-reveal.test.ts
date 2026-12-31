import { act, cleanup, renderHook } from "@testing-library/react";
import { REPLY_SETTLE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import {
  type KotobaAteWordRevealControl,
  useWordReveal,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";

const onSettled = vi.fn();

function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced }) as MediaQueryList),
  );
}

function renderReveal(submissionId: number | null) {
  return renderHook(() => useWordReveal({ submissionId, onSettled })).result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onSettled.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useWordReveal", () => {
  describe("動かす設定で言葉を決定した場合", () => {
    let result: { current: KotobaAteWordRevealControl };

    beforeEach(() => {
      stubReducedMotion(false);
      result = renderReveal(1);
    });

    test.each([
      ["返事が出終わる前", REPLY_SETTLE_MS - 1, false, 0],
      ["返事が出終わった後", REPLY_SETTLE_MS, true, 1],
    ])(
      "%sかどうかを返し、終わりを1回だけ知らせること",
      (_, elapsedMs, expected, settledCount) => {
        act(() => vi.advanceTimersByTime(elapsedMs));
        const { settled } = result.current.reveal;

        expect(settled).toBe(expected);
        expect(onSettled).toHaveBeenCalledTimes(settledCount);
      },
    );

    test("途中で終わらせると、すぐに出し終え、終わりを1回だけ知らせること", () => {
      act(() => result.current.finishReveal());
      const { settled } = result.current.reveal;
      act(() => vi.advanceTimersByTime(REPLY_SETTLE_MS));

      expect(settled).toBe(true);
      expect(onSettled).toHaveBeenCalledOnce();
    });
  });

  describe.each([
    ["動かす設定で、まだ決定していない", false, null, 0],
    ["動きを減らす設定で言葉を決定した", true, 1, 1],
  ])("%s場合", (_, reduced, submissionId, settledCount) => {
    beforeEach(() => {
      stubReducedMotion(reduced);
    });

    test("初めから出し終えていること", () => {
      const result = renderReveal(submissionId);

      expect(result.current.reveal.settled).toBe(true);
      expect(onSettled).toHaveBeenCalledTimes(settledCount);
    });
  });
});
