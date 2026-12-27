import { act, cleanup, renderHook } from "@testing-library/react";
import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import { planKotobaAteReply } from "@/games/kotoba-ate/ui/board/reply-timing";
import {
  type KotobaAteWordRevealControl,
  listRevealedKotobaAteWords,
  revealedKotobaAteWord,
  useWordReveal,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";

const answer = "きんにく";
const openedKana = [null, null, null, null];
const markedWords = ["にんめい", "はんいん"].map((word) => ({
  word,
  marks: markKotobaAteWord(word, answer),
}));
const { revealAtMs, settledMs } = planKotobaAteReply(markedWords, openedKana);
const allRevealed = revealedKotobaAteWord;
const onRevealKana = vi.fn();
const onSettled = vi.fn();

function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced }) as MediaQueryList),
  );
}

function renderReveal(submissionId: number | null) {
  return renderHook(() =>
    useWordReveal({
      openedKana,
      markedWords,
      submissionId,
      onRevealKana,
      onSettled,
    }),
  ).result;
}

function pickReveal({ reveal }: KotobaAteWordRevealControl) {
  const { revealedKanaCount, settled } = reveal;
  return { revealedKanaCount, settled };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onRevealKana.mockClear();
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
      ["決定した直後", 0, { revealedKanaCount: 0, settled: false }, 0],
      [
        "2文字目の返事の後",
        revealAtMs[1]!,
        { revealedKanaCount: 2, settled: false },
        0,
      ],
      ["返事が出そろった後", settledMs, allRevealed, 1],
    ])(
      "%sまでに見えた文字を数え、終わりを知らせること",
      (_, elapsedMs, expected, settledCount) => {
        act(() => vi.advanceTimersByTime(elapsedMs));
        const reveal = pickReveal(result.current);

        expect(reveal).toEqual(expected);
        expect(onSettled).toHaveBeenCalledTimes(settledCount);
      },
    );

    test("文字の返事を、出した順に知らせること", () => {
      act(() => vi.advanceTimersByTime(settledMs));

      expect(onRevealKana.mock.calls).toEqual([
        ["absent"],
        ["exact"],
        ["absent"],
        ["absent"],
      ]);
    });

    test("途中で終わらせると、残りをすぐに見せ、残りの知らせを出さないこと", () => {
      act(() => vi.advanceTimersByTime(revealAtMs[0]!));
      act(() => result.current.finishReveal());
      const reveal = pickReveal(result.current);
      act(() => vi.advanceTimersByTime(settledMs));

      expect(reveal).toEqual(allRevealed);
      expect(onRevealKana).toHaveBeenCalledOnce();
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

    test("初めから全部見せること", () => {
      const result = renderReveal(submissionId);

      expect(pickReveal(result.current)).toEqual(allRevealed);
      expect(onSettled).toHaveBeenCalledTimes(settledCount);
    });
  });
});

describe("listRevealedKotobaAteWords", () => {
  test("いちばん新しい言葉だけを、返事の出た文字までにすること", () => {
    const words = listRevealedKotobaAteWords(markedWords, {
      revealedKanaCount: 2,
      settled: false,
    });

    expect(words).toEqual([
      markedWords[0],
      { word: "はん", marks: ["absent", "exact"] },
    ]);
  });
});
