import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  useWadoKaichinPlay,
} from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

const { createPlayState } = _private;
type PlayState = ReturnType<typeof createPlayState>;

const dictionary = createWadoKaichinDictionary({
  words: ["決定断", "限定", "定住着"],
  readings: ["てい定体", "だん断"],
});
const problem = {
  surroundings: { left: "決", top: "限", right: "住", bottom: "着" },
};
const identified = {
  problem,
  identity: createWadoKaichinProblemIdentity(problem),
  workload: { earliestRank: 2, secondRank: 4, fewestContinuationCount: 6 },
};
const problemId = createProblemId(identified.identity);
const initial = createPlayState(identified, 1_000);

type HookResult = { current: ReturnType<typeof useWadoKaichinPlay> };

function renderPlay(): HookResult {
  return renderHook(() =>
    useWadoKaichinPlay("1", identified, problemId, dictionary),
  ).result;
}

function renderRestoredPlay(state: Partial<PlayState>): HookResult {
  savePlayState("wado-kaichin", problemId, {
    ...initial,
    ...state,
  } satisfies PlayState);
  return renderPlay();
}

function createDraft(kana: string, used = false) {
  return { kana, pendingRomaji: "", used };
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useWadoKaichinPlay", () => {
  let result: HookResult;

  describe("読みの途中まで打った場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({ draft: createDraft("て") });
    });

    test("打ち終えた読みの漢字を出し、開き直しても残すこと", () => {
      act(() => result.current.addKana("い"));

      const reopened = renderPlay();

      expect(result.current.candidates).toEqual(["定", "体"]);
      expect(reopened.current.draft.kana).toBe("てい");
    });

    test("英字でも続きを打てること", () => {
      act(() => result.current.typeRomaji("i"));
      const { draft } = result.current;

      expect(draft.kana).toBe("てい");
    });

    test("終わりの字の形を変えること", () => {
      act(() => result.current.changeKanaForm());
      const { draft } = result.current;

      expect(draft.kana).toBe("で");
    });

    test("終わりの字を消すこと", () => {
      act(() => result.current.eraseKana());
      const { draft } = result.current;

      expect(draft.kana).toBe("");
    });
  });

  describe("読みを打ち終えた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({ draft: createDraft("だん") });
    });

    test("一部だけ熟語になる漢字を入れると、その位置を返し、読みを残してプレイを続けること", () => {
      act(() => result.current.placeKanji("断"));
      const { progress, matchedPlaces, draft } = result.current;

      expect(progress).toBe("playing");
      expect(matchedPlaces).toEqual(["left"]);
      expect(draft).toEqual(createDraft("だん", true));
    });
  });

  describe("漢字を入れた場合", () => {
    beforeEach(() => {
      result = renderPlay();
      act(() => result.current.placeKanji("断"));
    });

    test("できた熟語の数を、操作として返すこと", () => {
      const { operation } = result.current;

      expect(operation?.madeWordCount).toBe(1);
    });

    test("同じ漢字をもう一度入れても、新しい操作にしないこと", () => {
      const { operation } = result.current;
      act(() => result.current.placeKanji("断"));

      expect(result.current.operation).toBe(operation);
    });
  });

  describe("合わない漢字を入れてある場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: {
          ...initial.session,
          puzzleState: { center: "断" },
          mismatchedKanji: ["断"],
        },
        draft: createDraft("てい"),
      });
    });

    test("4つとも熟語になる漢字を入れると、クリアにして結果を返すこと", () => {
      act(() => result.current.placeKanji("定"));
      const { progress, result: played } = result.current;

      expect(progress).toBe("clearing");
      expect(played).toMatchObject({
        mismatchedKanjiCount: 1,
        speedRule: { fullScoreMs: 25_600 },
        score: { breakdown: { accuracy: 15 } },
      });
    });

    test("もう一度遊ぶと、入れた漢字も読みも始めの状態に戻すこと", () => {
      act(() => result.current.replay());
      const { session, draft } = result.current;

      expect(session.puzzleState.center).toBeNull();
      expect(session.mismatchedKanji).toEqual([]);
      expect(draft).toEqual(createDraft(""));
    });
  });
});
