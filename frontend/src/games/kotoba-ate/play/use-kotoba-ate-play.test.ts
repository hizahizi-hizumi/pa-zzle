import { createProblemId } from "@pa-zzle/shared/problem-id";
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
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import {
  type KotobaAtePooledProblem,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { pauseSavedPlay, savePlayState } from "@/games/play-state-persistence";

function repeatKana(kana: string): string {
  return kana.repeat(4);
}

const problem = { answer: repeatKana("か"), openedIndex: 3 };
const pooled: KotobaAtePooledProblem = {
  problem,
  identity: createKotobaAteProblemIdentity(problem),
  answerSpelling: "表記",
};
const problemId = createProblemId(pooled.identity);
const wrongWord = repeatKana("さ");
const otherWrongWords = ["た", "な", "は", "ま", "や", "ら", "わ", "を"].map(
  repeatKana,
);
const startedAt = 1_000;
const submittedAt = 11_000;

type HookResult = { current: ReturnType<typeof useKotobaAtePlay> };

function renderPlay({
  guesses = [],
  draft,
  rejects,
}: {
  guesses?: readonly string[];
  draft: string;
  rejects?: KotobaAteRejectionReason;
}): HookResult {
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
  return result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: submittedAt });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useKotobaAtePlay", () => {
  let result: HookResult;

  describe("難易度だけで始めた場合", () => {
    beforeEach(() => {
      ({ result } = renderHook(() => useKotobaAtePlay("3")));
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
    beforeEach(() => {
      result = renderPlay({ draft: wrongWord });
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
    beforeEach(() => {
      result = renderPlay({ draft: "は" });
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

  describe.each([
    ["途中の", null],
    ["使い切った", submittedAt],
  ])("%sプレイの時計を止めた場合", (_, exhaustedAt) => {
    beforeEach(() => {
      const initial = _private.createPlayState(pooled, startedAt);
      savePlayState(
        "kotoba-ate",
        problemId,
        { ...initial, session: { ...initial.session, exhaustedAt } },
        kotobaAtePlayStateCodec,
      );
      const resume = pauseSavedPlay("kotoba-ate", problemId);
      vi.setSystemTime(submittedAt + 5_000);
      resume();
    });

    test("戻ると、止める前の経過時間を示すこと", () => {
      const { result: reopened } = renderHook(() =>
        useKotobaAtePlay("1", pooled, undefined, problemId),
      );
      const { elapsedMs } = reopened.current;

      expect(elapsedMs).toBe(submittedAt - startedAt);
    });
  });

  describe("断った言葉を残して開き直した場合", () => {
    beforeEach(() => {
      result = renderPlay({
        guesses: [wrongWord],
        draft: wrongWord,
        rejects: "repeated",
      });
    });

    test("断ったわけを残し、文字を足すと新しい言葉を始めること", () => {
      const restoredOperation = result.current.operation;
      act(() => result.current.draftInput.placeKana("か", "key"));
      const { draft } = result.current;

      expect(restoredOperation).toMatchObject({
        type: "rejected",
        reason: "repeated",
      });
      expect(draft.placed).toEqual(["か", null, null, null]);
    });
  });

  describe("答えがそろっている場合", () => {
    beforeEach(() => {
      result = renderPlay({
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
          problem.answer.length,
        ),
      );
    });
  });

  describe.each([
    ["当てた", problem.answer, 0],
    ["外れた", wrongWord, 3_000],
  ])("%s言葉に返事を見せている場合", (_, draft, resumedMs) => {
    const submittedElapsedMs = submittedAt - startedAt;

    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ["Date", "setInterval", "clearInterval"],
        now: submittedAt,
      });
      result = renderPlay({ draft });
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
    beforeEach(() => {
      result = renderPlay({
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
    beforeEach(() => {
      result = renderPlay({ draft: "か" });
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
});
