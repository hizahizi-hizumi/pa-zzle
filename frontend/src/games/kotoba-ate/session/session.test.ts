import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  appendKotobaAteSessionKana,
  canInputKotobaAteSession,
  changeLastKotobaAteSessionKanaForm,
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
  test("答えと違う言葉では、回数を1つ使ってプレイを続けること", () => {
    const { session, rejection } = submitKotobaAteSessionDraft(
      appendKotobaAteSessionKana(startedSession, wrongWords[0]!),
      acceptedWords,
      submittedAt,
    );

    expect(rejection).toBeNull();
    expect(session).toMatchObject({
      status: "playing",
      puzzleState: { guesses: [wrongWords[0]], draft: "" },
      exhaustedAt: null,
    });
  });

  test("辞書に無い言葉では、理由を返して session を変えないこと", () => {
    const drafted = appendKotobaAteSessionKana(startedSession, wrongWords[0]!);
    const submission = submitKotobaAteSessionDraft(
      drafted,
      new Set(),
      submittedAt,
    );

    expect(submission).toEqual({ session: drafted, rejection: "unknown" });
    expect(submission.session).toBe(drafted);
  });

  test("答えを入れるとクリアし、その時刻を残すこと", () => {
    const { status, clearedAt, exhaustedAt } = clearedSession;

    expect({ status, clearedAt, exhaustedAt }).toEqual({
      status: "cleared",
      clearedAt: submittedAt,
      exhaustedAt: null,
    });
  });

  test("最後の1回で外すと、プレイ中のまま使い切った時刻を残すこと", () => {
    const { status, clearedAt, exhaustedAt } = exhaustedSession;
    const exhausted = isKotobaAteSessionExhausted(exhaustedSession);

    expect(exhausted).toBe(true);
    expect({ status, clearedAt, exhaustedAt }).toEqual({
      status: "playing",
      clearedAt: null,
      exhaustedAt: submittedAt,
    });
  });
});

describe.each([
  ["クリアした", clearedSession],
  ["使い切った", exhaustedSession],
])("%s 後の場合", (_, session) => {
  const operations = [
    [
      "文字を入れる",
      (current: KotobaAteSession) => appendKotobaAteSessionKana(current, "か"),
    ],
    ["文字を消す", eraseKotobaAteSessionKana],
    ["文字を変える", changeLastKotobaAteSessionKanaForm],
    [
      "決定する",
      (current: KotobaAteSession) =>
        submitKotobaAteSessionDraft(current, acceptedWords, submittedAt)
          .session,
    ],
  ] as const;

  test.each(operations)("%s 操作を受け付けないこと", (_label, operate) => {
    const operated = operate(session);

    expect(operated).toBe(session);
    expect(canInputKotobaAteSession(session)).toBe(false);
  });
});

describe("入力中の言葉の操作", () => {
  const drafted = appendKotobaAteSessionKana(startedSession, "かは");

  test.each([
    [
      "足す",
      (session: KotobaAteSession) => appendKotobaAteSessionKana(session, "ん"),
      "かはん",
    ],
    ["消す", eraseKotobaAteSessionKana, "か"],
    ["変える", changeLastKotobaAteSessionKanaForm, "かば"],
  ])("最後の文字を%sこと", (_, operate, expected) => {
    const operated = operate(drafted);

    expect(operated.puzzleState.draft).toBe(expected);
  });

  test("変わらない操作では同じ session を返すこと", () => {
    const operated = eraseKotobaAteSessionKana(startedSession);

    expect(operated).toBe(startedSession);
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
