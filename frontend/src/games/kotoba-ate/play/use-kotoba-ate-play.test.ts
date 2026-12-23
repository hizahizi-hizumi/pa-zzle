import { act, cleanup, renderHook } from "@testing-library/react";
import { kotobaAtePlayStateCodec } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  _private,
  createKotobaAteResult,
  useKotobaAtePlay,
} from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAtePooledProblem } from "@/games/kotoba-ate/problem/problem-pool";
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
  savePlayState(
    "kotoba-ate",
    problemId,
    {
      ...initial,
      session: { ...initial.session, puzzleState: { guesses, draft } },
    },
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
  describe("辞書を読み込んだ後の場合", () => {
    test("答えと違う言葉を決定すると、印を付けた行を足すこと", async () => {
      const result = await renderPlay({ draft: wrongWord });
      act(() => result.current.submitDraft());
      const { markedWords, kanaMarks, draft, operation } = result.current;

      expect(markedWords.map(({ word }) => word)).toEqual([
        problem.opener,
        wrongWord,
      ]);
      expect(kanaMarks.get("さ")).toBe("absent");
      expect(draft).toBe("");
      expect(operation?.type).toBe("submitted");
    });

    test("辞書に無い言葉を決定すると、理由を知らせて入力を残すこと", async () => {
      const result = await renderPlay({ draft: unknownWord });
      act(() => result.current.submitDraft());
      const { markedWords, draft, operation } = result.current;

      expect(operation).toMatchObject({ type: "rejected", reason: "unknown" });
      expect(draft).toBe(unknownWord);
      expect(markedWords).toHaveLength(1);
    });

    test("答えを決定すると、クリア演出に入り結果を返すこと", async () => {
      const result = await renderPlay({
        guesses: [wrongWord],
        draft: problem.answer,
      });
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

    test("最後の1回で外すと、結果を出さずに使い切りにすること", async () => {
      const result = await renderPlay({
        guesses: kotobaAteKanaList
          .slice(1 - KOTOBA_ATE_GUESS_LIMIT)
          .map(repeatKana),
        draft: wrongWord,
      });
      act(() => result.current.submitDraft());
      const { exhausted, progress, completedAt, elapsedMs } = result.current;

      expect({ exhausted, progress, completedAt, elapsedMs }).toEqual({
        exhausted: true,
        progress: "playing",
        completedAt: null,
        elapsedMs: submittedAt - startedAt,
      });
    });
  });

  describe("知らせが出ている場合", () => {
    let result: HookResult;

    beforeEach(async () => {
      result = await renderPlay({ draft: "か" });
      act(() => result.current.submitDraft());
    });

    test("次の文字を入れると知らせを消すこと", () => {
      act(() => result.current.appendKana("き"));
      const { draft, operation } = result.current;

      expect({ draft, operation }).toEqual({ draft: "かき", operation: null });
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
    let result: HookResult;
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

    test("待つ間に文字を消すと、決定を取りやめること", () => {
      act(() => result.current.eraseKana());
      const { waitingForDictionary, draft } = result.current;

      expect(waitingForDictionary).toBe(false);
      expect(draft).toHaveLength(KOTOBA_ATE_WORD_LENGTH - 1);
    });
  });

  test("辞書を待つ間も、文字の足りない言葉はすぐに断ること", async () => {
    vi.mocked(loadKotobaAteAcceptedWords).mockReturnValue(
      new Promise(() => {}),
    );
    const result = await renderPlay({ draft: "か" });
    act(() => result.current.submitDraft());
    const { waitingForDictionary, operation } = result.current;

    expect(waitingForDictionary).toBe(false);
    expect(operation).toMatchObject({ reason: "incomplete" });
  });

  describe("辞書の読み込みに失敗した場合", () => {
    let result: HookResult;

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

    test("読み込めるようになってから決定すると、読み直して言葉を受けること", async () => {
      vi.mocked(loadKotobaAteAcceptedWords).mockResolvedValue(acceptedWords);
      await act(async () => result.current.submitDraft());
      const { status } = result.current;

      expect(status).toBe("cleared");
    });
  });
});
