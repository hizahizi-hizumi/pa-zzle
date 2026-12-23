import { act, cleanup, renderHook } from "@testing-library/react";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  getRevealShownMs,
  REVEAL_SETTLED_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import { useWordReveal } from "@/games/kotoba-ate/ui/board/use-word-reveal";

const allRevealed = {
  revealedKanaCount: KOTOBA_ATE_WORD_LENGTH,
  settled: true,
};

function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced }) as MediaQueryList),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useWordReveal", () => {
  describe("動かす設定で言葉を決定した場合", () => {
    let result: { current: ReturnType<typeof useWordReveal> };

    beforeEach(() => {
      stubReducedMotion(false);
      ({ result } = renderHook(() => useWordReveal(1)));
    });

    test.each([
      ["決定した直後", 0, { revealedKanaCount: 0, settled: false }],
      [
        "2文字目がめくれた後",
        getRevealShownMs(1),
        { revealedKanaCount: 2, settled: false },
      ],
      ["全部めくれた後", REVEAL_SETTLED_MS, allRevealed],
    ])("%sまでに見えた文字を数えること", (_, elapsedMs, expected) => {
      act(() => vi.advanceTimersByTime(elapsedMs));
      const { revealedKanaCount, settled } = result.current;

      expect({ revealedKanaCount, settled }).toEqual(expected);
    });
  });

  describe.each([
    ["動かす設定で、まだ決定していない", false, null],
    ["動きを減らす設定で言葉を決定した", true, 1],
  ])("%s場合", (_, reduced, submissionId) => {
    beforeEach(() => {
      stubReducedMotion(reduced);
    });

    test("初めから全部見せること", () => {
      const { result } = renderHook(() => useWordReveal(submissionId));

      expect(result.current).toEqual(allRevealed);
    });
  });
});
