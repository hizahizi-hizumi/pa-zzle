import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  appendKotobaAteSessionKana,
  canInputKotobaAteSession,
  changeLastKotobaAteSessionKanaForm,
  clearKotobaAteSessionDraft,
  createKotobaAteSession,
  eraseKotobaAteSessionKana,
  getKotobaAteSessionElapsedMs,
  getKotobaAteSessionResult,
  isKotobaAteSessionExhausted,
  type KotobaAteSession,
  submitKotobaAteSessionDraft,
} from "@/games/kotoba-ate/session/session";

function repeatKana(kana: string): string {
  return kana.repeat(KOTOBA_ATE_WORD_LENGTH);
}

const acceptedWords = new Set(kotobaAteKanaList.map(repeatKana));
const problem: KotobaAteProblem = {
  opener: repeatKana("あ"),
  answer: repeatKana("か"),
};
const wrongWords = ["さ", "た", "な", "は", "ま", "や", "ら", "わ", "ん"]
  .map(repeatKana)
  .slice(0, KOTOBA_ATE_GUESS_LIMIT);
const startedAt = 1_000;
const submittedAt = 61_000;
const startedSession = createKotobaAteSession(problem, startedAt);

function submitWords(
  session: KotobaAteSession,
  words: readonly string[],
): KotobaAteSession {
  return words.reduce(
    (current, word) =>
      submitKotobaAteSessionDraft(
        appendKotobaAteSessionKana(current, word),
        acceptedWords,
        submittedAt,
      ).session,
    session,
  );
}

const clearedSession = submitWords(startedSession, [
  wrongWords[0]!,
  problem.answer,
]);
const exhaustedSession = submitWords(startedSession, wrongWords);
const draftedSession = appendKotobaAteSessionKana(startedSession, "かは");
const endedSessions = [
  ["クリアした", clearedSession],
  ["使い切った", exhaustedSession],
] as const;

describe("createKotobaAteSession", () => {
  test("答えと同じ言葉から始まる問題を拒むこと", () => {
    const act = () =>
      createKotobaAteSession(
        { opener: problem.answer, answer: problem.answer },
        startedAt,
      );

    expect(act).toThrow(RangeError);
  });
});

describe("submitKotobaAteSessionDraft", () => {
  describe("答えと違う言葉の場合", () => {
    const wrongSession = appendKotobaAteSessionKana(
      startedSession,
      wrongWords[0]!,
    );

    test("回数を1つ使ってプレイを続けること", () => {
      const submission = submitKotobaAteSessionDraft(
        wrongSession,
        acceptedWords,
        submittedAt,
      );

      expect(submission).toMatchObject({
        rejection: null,
        session: {
          status: "playing",
          puzzleState: { guesses: [wrongWords[0]], draft: "" },
          exhaustedAt: null,
        },
      });
    });

    test("辞書に無ければ、理由を返して session を変えないこと", () => {
      const { session, rejection } = submitKotobaAteSessionDraft(
        wrongSession,
        new Set(),
        submittedAt,
      );

      expect(rejection).toBe("unknown");
      expect(session).toBe(wrongSession);
    });
  });

  test("答えを入れるとクリアし、その時刻を残すこと", () => {
    const { session } = submitKotobaAteSessionDraft(
      appendKotobaAteSessionKana(startedSession, problem.answer),
      acceptedWords,
      submittedAt,
    );

    expect(session).toMatchObject({
      status: "cleared",
      clearedAt: submittedAt,
      exhaustedAt: null,
    });
  });

  describe("最後の1回の場合", () => {
    const lastSession = submitWords(startedSession, wrongWords.slice(0, -1));

    test("外すと、プレイ中のまま使い切った時刻を残すこと", () => {
      const { session } = submitKotobaAteSessionDraft(
        appendKotobaAteSessionKana(lastSession, wrongWords.at(-1)!),
        acceptedWords,
        submittedAt,
      );

      expect(session).toMatchObject({
        status: "playing",
        clearedAt: null,
        exhaustedAt: submittedAt,
      });
    });
  });

  test.each(endedSessions)("%s後の決定を受け付けないこと", (_, ended) => {
    const { session } = submitKotobaAteSessionDraft(
      ended,
      acceptedWords,
      submittedAt,
    );

    expect(session).toBe(ended);
  });
});

describe("isKotobaAteSessionExhausted", () => {
  test.each([
    ["始めた", startedSession, false],
    ["クリアした", clearedSession, false],
    ["使い切った", exhaustedSession, true],
  ])("%s session を見分けること", (_, session, expected) => {
    const exhausted = isKotobaAteSessionExhausted(session);

    expect(exhausted).toBe(expected);
  });
});

describe("canInputKotobaAteSession", () => {
  test.each([
    ["始めた", startedSession, true],
    ["クリアした", clearedSession, false],
    ["使い切った", exhaustedSession, false],
  ])("%s session を見分けること", (_, session, expected) => {
    const accepted = canInputKotobaAteSession(session);

    expect(accepted).toBe(expected);
  });
});

describe("appendKotobaAteSessionKana", () => {
  test("入力中の言葉の後ろに足すこと", () => {
    const session = appendKotobaAteSessionKana(draftedSession, "ん");

    expect(session.puzzleState.draft).toBe("かはん");
  });

  test.each(endedSessions)("%s後は足さないこと", (_, ended) => {
    const session = appendKotobaAteSessionKana(ended, "ん");

    expect(session).toBe(ended);
  });
});

describe("eraseKotobaAteSessionKana", () => {
  test("最後の文字を消すこと", () => {
    const session = eraseKotobaAteSessionKana(draftedSession);

    expect(session.puzzleState.draft).toBe("か");
  });

  describe("消す文字が無い場合", () => {
    test("同じ session を返すこと", () => {
      const session = eraseKotobaAteSessionKana(startedSession);

      expect(session).toBe(startedSession);
    });
  });

  test.each(endedSessions)("%s後は消さないこと", (_, ended) => {
    const session = eraseKotobaAteSessionKana(ended);

    expect(session).toBe(ended);
  });
});

describe("clearKotobaAteSessionDraft", () => {
  test("入力中の言葉だけを空にすること", () => {
    const session = clearKotobaAteSessionDraft(draftedSession);

    expect(session).toEqual(startedSession);
  });

  test.each(endedSessions)("%s後は空にしないこと", (_, ended) => {
    const session = clearKotobaAteSessionDraft(ended);

    expect(session).toBe(ended);
  });
});

describe("changeLastKotobaAteSessionKanaForm", () => {
  test("最後の文字を次の形に変えること", () => {
    const session = changeLastKotobaAteSessionKanaForm(draftedSession);

    expect(session.puzzleState.draft).toBe("かば");
  });

  test.each(endedSessions)("%s後は変えないこと", (_, ended) => {
    const session = changeLastKotobaAteSessionKanaForm(ended);

    expect(session).toBe(ended);
  });
});

describe("getKotobaAteSessionElapsedMs", () => {
  const later = submittedAt + 30_000;

  test.each([
    ["プレイ中は今", startedSession, later - startedAt],
    ["使い切った後は使い切った時刻", exhaustedSession, submittedAt - startedAt],
    ["クリアした後はクリアした時刻", clearedSession, submittedAt - startedAt],
  ])("%s までの時間を返すこと", (_, session, expected) => {
    const elapsedMs = getKotobaAteSessionElapsedMs(session, later);

    expect(elapsedMs).toBe(expected);
  });
});

describe("getKotobaAteSessionResult", () => {
  test("クリアしたプレイの時間と、当てるまでの回数を返すこと", () => {
    const result = getKotobaAteSessionResult(clearedSession);

    expect(result).toEqual({
      elapsedMs: submittedAt - startedAt,
      guessCount: 2,
    });
  });

  test("使い切ったプレイには結果を返さないこと", () => {
    const result = getKotobaAteSessionResult(exhaustedSession);

    expect(result).toBeNull();
  });
});
