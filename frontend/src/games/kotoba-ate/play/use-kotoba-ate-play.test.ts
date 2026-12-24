import { act, cleanup, renderHook } from "@testing-library/react";
import {
  type KotobaAteOperation,
  type KotobaAteRejectionReason,
  kotobaAtePlayStateCodec,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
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
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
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
const problem = { answer: repeatKana("か"), openedIndex: 3 };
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
  rejects,
}: {
  guesses?: readonly string[];
  draft: string;
  rejects?: KotobaAteRejectionReason;
}): Promise<HookResult> {
  const initial = _private.createPlayState(pooled, startedAt);
  const session = {
    ...initial.session,
    puzzleState: { guesses, draft: createKotobaAteDraft(4, draft) },
  };
  const operation: KotobaAteOperation | null =
    rejects === undefined
      ? null
      : { id: 0, type: "rejected", reason: rejects, changesNotice: true };
  savePlayState(
    "kotoba-ate",
    problemId,
    { ...initial, session, operation },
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

    test("その難易度の問題集の問題を、1文字だけ開いた盤面で始めること", () => {
      const { problemIdentity, markedWords, openedKana } = result.current;

      expect(listKotobaAtePoolProblemIds("3")).toContain(
        createProblemId(problemIdentity),
      );
      expect(markedWords).toEqual([]);
      expect(openedKana.filter((kana) => kana !== null)).toHaveLength(1);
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
      act(() => result.current.draftInput.submitDraft());
      const { markedWords, draft, operation, latestSubmissionId } =
        result.current;

      expect(markedWords.map(({ word }) => word)).toEqual([wrongWord]);
      expect(draft).toEqual(createKotobaAteDraft(4));
      expect(operation).toEqual({
        id: latestSubmissionId,
        type: "submitted",
        marks: markedWords[0]?.marks,
        exhausts: false,
      });
    });
  });

  describe("入力の途中の場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: "は" });
    });

    test.each([
      [
        "足す",
        "typed",
        "はか",
        () => result.current.draftInput.placeKana("か", "key"),
      ],
      [
        "変える",
        "changed",
        "ば",
        () => result.current.draftInput.changeKanaForm(),
      ],
      ["消す", undefined, "", () => result.current.draftInput.eraseKana()],
    ])(
      "文字を%s操作を、その種類の知らせにすること",
      (_, type, expectedDraft, operate) => {
        act(operate);
        const { draft, operation } = result.current;

        expect({
          draft: draft.placed.join(""),
          type: operation?.type,
        }).toEqual({
          draft: expectedDraft,
          type,
        });
      },
    );
  });

  describe("断った言葉を残して開き直した場合", () => {
    beforeEach(async () => {
      result = await renderPlay({ draft: unknownWord, rejects: "unknown" });
    });

    test("断ったわけを残し、文字を足すと新しい言葉を始めること", () => {
      const restoredOperation = result.current.operation;
      act(() => result.current.draftInput.placeKana("か", "key"));
      const { draft } = result.current;

      expect(restoredOperation).toMatchObject({
        type: "rejected",
        reason: "unknown",
      });
      expect(draft).toEqual(createKotobaAteDraft(4, "か"));
    });
  });

  describe("答えがそろっている場合", () => {
    beforeEach(async () => {
      result = await renderPlay({
        guesses: [wrongWord],
        draft: problem.answer,
      });
    });

    test("決定すると結果を決め、返事を見せ終えてからクリア演出に入ること", () => {
      act(() => result.current.draftInput.submitDraft());
      const progressWhileReplying = result.current.progress;
      act(() => result.current.draftInput.completeReply());
      const play = result.current;

      expect(progressWhileReplying).toBe("playing");
      expect(play.progress).toBe("clearing");
      expect(play.result).toEqual(
        createKotobaAteResult(
          { elapsedMs: submittedAt - startedAt, guessCount: 2 },
          pooled.targetGuessCount,
        ),
      );
    });
  });

  describe.each([
    ["当てた", problem.answer, 0],
    ["外れた", wrongWord, 3_000],
  ])("%s言葉に返事を見せている場合", (_, draft, resumedMs) => {
    const submittedElapsedMs = submittedAt - startedAt;

    beforeEach(async () => {
      vi.useFakeTimers({
        toFake: ["Date", "setInterval", "clearInterval"],
        now: submittedAt,
      });
      result = await renderPlay({ draft });
      act(() => result.current.draftInput.submitDraft());
    });

    test("時計を決定した時刻で止め、見せ終えると外れたときだけ進めること", () => {
      act(() => vi.advanceTimersByTime(2_000));
      const elapsedWhileReplying = result.current.elapsedMs;
      act(() => result.current.draftInput.completeReply());
      act(() => vi.advanceTimersByTime(1_000));
      const elapsedAfterReply = result.current.elapsedMs;

      expect(elapsedWhileReplying).toBe(submittedElapsedMs);
      expect(elapsedAfterReply).toBe(submittedElapsedMs + resumedMs);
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
      act(() => result.current.draftInput.submitDraft());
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
      act(() => result.current.draftInput.submitDraft());
    });

    test("リセットすると、同じ問題を新しい時刻で始めること", () => {
      act(() => result.current.replay());
      const { draft, operation, startedAt: restartedAt } = result.current;

      expect({ draft, operation, restartedAt }).toEqual({
        draft: createKotobaAteDraft(4),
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
      act(() => result.current.draftInput.submitDraft());
    });

    test("回数を使わずに読み込みを待つこと", () => {
      const { waitingForDictionary, markedWords } = result.current;

      expect(waitingForDictionary).toBe(true);
      expect(markedWords).toEqual([]);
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
  });

  describe("辞書を読み込んでいて、文字が足りない場合", () => {
    beforeEach(async () => {
      vi.mocked(loadKotobaAteAcceptedWords).mockReturnValue(
        new Promise(() => {}),
      );
      result = await renderPlay({ draft: "か" });
    });

    test("決定すると、読み込みを待たずに断ること", () => {
      act(() => result.current.draftInput.submitDraft());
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
      await act(async () => result.current.draftInput.submitDraft());
      const { operation, draft, markedWords } = result.current;

      expect(operation).toMatchObject({ reason: "dictionary-unavailable" });
      expect(draft).toEqual(createKotobaAteDraft(4, problem.answer));
      expect(markedWords).toEqual([]);
    });

    describe("また読み込めるようになった場合", () => {
      beforeEach(() => {
        vi.mocked(loadKotobaAteAcceptedWords).mockResolvedValue(acceptedWords);
      });

      test("決定すると、読み直して言葉を受けること", async () => {
        await act(async () => result.current.draftInput.submitDraft());
        const { status } = result.current;

        expect(status).toBe("cleared");
      });
    });
  });
});
