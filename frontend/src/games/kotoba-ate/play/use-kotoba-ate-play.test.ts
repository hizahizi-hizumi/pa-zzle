import { act, cleanup, renderHook } from "@testing-library/react";
import { kotobaAtePlayStateCodec } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  _private,
  createKotobaAteResult,
  useKotobaAtePlay,
} from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  type KotobaAtePooledProblem,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteAcceptedWords,
} from "@/games/kotoba-ate/puzzle/word";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords: vi.fn(),
}));

function repeatKana(kana: string): string {
  return kana.repeat(KOTOBA_ATE_WORD_LENGTH);
}

const unknownWord = repeatKana("ん");
const acceptedWords: KotobaAteAcceptedWords = new Set(
  kotobaAteKanaList.map(repeatKana).filter((word) => word !== unknownWord),
);
const problem = { opener: repeatKana("あ"), answer: repeatKana("か") };
const pooled: KotobaAtePooledProblem = {
  problem,
  identity: createKotobaAteProblemIdentity(problem),
  answerSpelling: "表記",
  targetGuessCount: 3,
};
const problemId = createProblemId(pooled.identity);
const wrongWord = repeatKana("さ");
const otherWrongWords = ["た", "な", "は", "ま", "や", "ら", "わ", "を"].map(
  repeatKana,
);
const startedAt = 1_000;
const submittedAt = 11_000;

type HookResult = { current: ReturnType<typeof useKotobaAtePlay> };

async function renderPlay({
  guesses = [],
  draft,
}: {
  guesses?: readonly string[];
  draft: string;
}): Promise<HookResult> {
  const initial = _private.createPlayState(pooled, startedAt);
  const session = { ...initial.session, puzzleState: { guesses, draft } };
  savePlayState(
    "kotoba-ate",
    problemId,
    { ...initial, session },
    kotobaAtePlayStateCodec,
  );
  const { result } = renderHook(() =>
    useKotobaAtePlay("1", pooled, undefined, problemId),
  );
  await act(async () => {});
  return result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: submittedAt });
  vi.mocked(loadKotobaAteAcceptedWords).mockReset();
  vi.mocked(loadKotobaAteAcceptedWords).mockResolvedValue(acceptedWords);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useKotobaAtePlay", () => {
  let result: HookResult;

  describe("難易度だけで始めた場合", () => {
    beforeEach(async () => {
      ({ result } = renderHook(() => useKotobaAtePlay("3")));
      await act(async () => {});
    });

    test("その難易度の問題集の問題を、最初の1語だけの盤面で始めること", () => {
      const { problemIdentity, markedWords } = result.current;

      expect(listKotobaAtePoolProblemIds("3")).toContain(
        createProblemId(problemIdentity),
      );
      expect(markedWords).toHaveLength(1);
    });

    test("別の問題を始めると、同じ難易度の違う問題を始めること", () => {
      const firstProblemId = createProblemId(result.current.problemIdentity);
      act(() => result.current.startNewProblem());
      const nextProblemId = createProblemId(result.current.problemIdentity);

      expect(nextProblemId).not.toBe(firstProblemId);
      expect(listKotobaAtePoolProblemIds("3")).toContain(nextProblemId);
    });
  });

  describe("答えと違う言葉がそろっている場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: wrongWord });
    });

    test("決定すると、印を付けた行を足して入力を空にすること", () => {
      act(() => result.current.submitDraft());
      const { markedWords, draft, operation, latestSubmissionId } =
        result.current;

      expect(markedWords.map(({ word }) => word)).toEqual([
        problem.opener,
        wrongWord,
      ]);
      expect(draft).toBe("");
      expect(operation).toEqual({
        id: latestSubmissionId,
        type: "submitted",
        marks: markedWords[1]?.marks,
        exhausts: false,
      });
    });

    test("文字を足すと、言葉を変えずに入りきらないことを知らせること", () => {
      act(() => result.current.appendKana("か"));
      const { draft, operation } = result.current;

      expect(draft).toBe(wrongWord);
      expect(operation).toMatchObject({ type: "rejected", reason: "full" });
    });
  });

  describe("入力の途中の場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: "は" });
    });

    test.each([
      ["足す", "typed", "はか", () => result.current.appendKana("か")],
      ["変える", "changed", "ば", () => result.current.changeLastKanaForm()],
      ["消す", undefined, "", () => result.current.eraseKana()],
    ])(
      "文字を%s操作を、その種類の知らせにすること",
      (_, type, expectedDraft, operate) => {
        act(operate);
        const { draft, operation } = result.current;

        expect({ draft, type: operation?.type }).toEqual({
          draft: expectedDraft,
          type,
        });
      },
    );
  });

  describe("辞書に無い言葉がそろっている場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: unknownWord });
    });

    test("決定すると、理由を知らせて入力を残すこと", () => {
      act(() => result.current.submitDraft());
      const { markedWords, draft, operation } = result.current;

      expect(operation).toMatchObject({ type: "rejected", reason: "unknown" });
      expect(draft).toBe(unknownWord);
      expect(markedWords).toHaveLength(1);
    });
  });

  describe("辞書に無い言葉を断った後の場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: unknownWord });
      act(() => result.current.submitDraft());
    });

    test("文字を足すと、断った言葉の代わりに新しい言葉を始めること", () => {
      act(() => result.current.appendKana("か"));
      const { draft, operation } = result.current;

      expect(draft).toBe("か");
      expect(operation).toMatchObject({ type: "typed" });
    });

    test("文字を打ち始めると、断った言葉を空けること", () => {
      act(() => result.current.prepareForKana());
      const { draft, operation } = result.current;

      expect({ draft, operation }).toEqual({ draft: "", operation: null });
    });

    test("開き直しても、断ったわけを残し、文字を足すと新しい言葉を始めること", async () => {
      cleanup();
      const { result: reopened } = renderHook(() =>
        useKotobaAtePlay("1", pooled, undefined, problemId),
      );
      await act(async () => {});
      const restoredOperation = reopened.current.operation;
      act(() => reopened.current.appendKana("か"));
      const { draft } = reopened.current;

      expect(restoredOperation).toMatchObject({
        type: "rejected",
        reason: "unknown",
      });
      expect(draft).toBe("か");
    });

    test("文字を消すと、断った言葉の残りを直せること", () => {
      act(() => result.current.eraseKana());
      act(() => result.current.appendKana("か"));
      const { draft } = result.current;

      expect(draft).toBe(`${unknownWord.slice(0, -1)}か`);
    });
  });

  describe("答えがそろっている場合", () => {
    beforeEach(async () => {
      result = await renderPlay({
        guesses: [wrongWord],
        draft: problem.answer,
      });
    });

    test("決定すると、クリア演出に入り結果を返すこと", () => {
      act(() => result.current.submitDraft());
      const play = result.current;

      expect(play.progress).toBe("clearing");
      expect(play.result).toEqual(
        createKotobaAteResult(
          { elapsedMs: submittedAt - startedAt, guessCount: 2 },
          pooled.targetGuessCount,
        ),
      );
    });
  });

  describe("最後の1回に答えと違う言葉がそろっている場合", () => {
    beforeEach(async () => {
      result = await renderPlay({
        guesses: otherWrongWords.slice(0, KOTOBA_ATE_GUESS_LIMIT - 1),
        draft: wrongWord,
      });
    });

    test("決定すると、結果を出さずに使い切りにすること", () => {
      act(() => result.current.submitDraft());
      const { exhausted, progress, completedAt, operation } = result.current;

      expect({ exhausted, progress, completedAt }).toEqual({
        exhausted: true,
        progress: "playing",
        completedAt: null,
      });
      expect(operation).toMatchObject({ exhausts: true });
    });
  });

  describe("文字の足りない言葉を断った後の場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: "か" });
      act(() => result.current.submitDraft());
    });

    test("もう一度決定すると、知らせの変わらない断りにすること", () => {
      const firstOperation = result.current.operation;
      act(() => result.current.submitDraft());
      const { operation } = result.current;

      expect(firstOperation).toMatchObject({ changesNotice: true });
      expect(operation).toMatchObject({
        reason: "incomplete",
        changesNotice: false,
      });
    });

    test("リセットすると、同じ問題を新しい時刻で始めること", () => {
      act(() => result.current.replay());
      const { draft, operation, startedAt: restartedAt } = result.current;

      expect({ draft, operation, restartedAt }).toEqual({
        draft: "",
        operation: null,
        restartedAt: submittedAt,
      });
    });
  });

  describe("辞書を読み込んでいる途中で決定した場合", () => {
    let finishLoading: (words: KotobaAteAcceptedWords) => void;

    beforeEach(async () => {
      const loading = Promise.withResolvers<KotobaAteAcceptedWords>();
      finishLoading = loading.resolve;
      vi.mocked(loadKotobaAteAcceptedWords).mockReturnValue(loading.promise);
      result = await renderPlay({ draft: problem.answer });
      act(() => result.current.submitDraft());
    });

    test("回数を使わずに読み込みを待つこと", () => {
      const { waitingForDictionary, markedWords } = result.current;

      expect(waitingForDictionary).toBe(true);
      expect(markedWords).toHaveLength(1);
    });

    test("読み込みが終わると、決定した時刻でその言葉を受けること", async () => {
      vi.setSystemTime(submittedAt + 5_000);
      await act(async () => finishLoading(acceptedWords));
      const { waitingForDictionary, completedAt } = result.current;

      expect({ waitingForDictionary, completedAt }).toEqual({
        waitingForDictionary: false,
        completedAt: submittedAt,
      });
    });

    test("待つ間に文字を足しても、決定を待ち続けること", () => {
      act(() => result.current.appendKana("さ"));
      const { waitingForDictionary, draft } = result.current;

      expect({ waitingForDictionary, draft }).toEqual({
        waitingForDictionary: true,
        draft: problem.answer,
      });
    });

    test("待つ間に文字を消すと、決定を取りやめること", () => {
      act(() => result.current.eraseKana());
      const { waitingForDictionary, draft } = result.current;

      expect(waitingForDictionary).toBe(false);
      expect(draft).toHaveLength(KOTOBA_ATE_WORD_LENGTH - 1);
    });
  });

  describe("辞書を読み込んでいて、文字が足りない場合", () => {
    beforeEach(async () => {
      vi.mocked(loadKotobaAteAcceptedWords).mockReturnValue(
        new Promise(() => {}),
      );
      result = await renderPlay({ draft: "か" });
    });

    test("決定すると、読み込みを待たずに断ること", () => {
      act(() => result.current.submitDraft());
      const { waitingForDictionary, operation } = result.current;

      expect(waitingForDictionary).toBe(false);
      expect(operation).toMatchObject({ reason: "incomplete" });
    });
  });

  describe("辞書の読み込みに失敗した場合", () => {
    beforeEach(async () => {
      vi.mocked(loadKotobaAteAcceptedWords).mockRejectedValue(new Error());
      result = await renderPlay({ draft: problem.answer });
    });

    test("決定すると、回数を使わずに読めないことを知らせること", async () => {
      await act(async () => result.current.submitDraft());
      const { operation, draft, markedWords } = result.current;

      expect(operation).toMatchObject({ reason: "dictionary-unavailable" });
      expect(draft).toBe(problem.answer);
      expect(markedWords).toHaveLength(1);
    });

    describe("また読み込めるようになった場合", () => {
      beforeEach(() => {
        vi.mocked(loadKotobaAteAcceptedWords).mockResolvedValue(acceptedWords);
      });

      test("決定すると、読み直して言葉を受けること", async () => {
        await act(async () => result.current.submitDraft());
        const { status } = result.current;

        expect(status).toBe("cleared");
      });
    });
  });
});
