import { createKotobaAtePlayAttemptProgress } from "@/games/kotoba-ate/play-attempt";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { createKotobaAteSession } from "@/games/kotoba-ate/session/session";

const wrongWord = "さ".repeat(KOTOBA_ATE_WORD_LENGTH);
const startedSession = createKotobaAteSession(
  {
    opener: "あ".repeat(KOTOBA_ATE_WORD_LENGTH),
    answer: "か".repeat(KOTOBA_ATE_WORD_LENGTH),
  },
  1_000,
);
const playingSession = {
  ...startedSession,
  puzzleState: {
    guesses: [wrongWord, wrongWord],
    draft: createKotobaAteDraft("か"),
  },
};
const exhaustedSession = {
  ...startedSession,
  puzzleState: {
    guesses: Array.from({ length: KOTOBA_ATE_GUESS_LIMIT }, () => wrongWord),
    draft: createKotobaAteDraft(),
  },
  exhaustedAt: 21_000,
};

describe("createKotobaAtePlayAttemptProgress", () => {
  test.each([
    ["途中のプレイ", playingSession, { elapsedMs: 40_000, guessCount: 2 }],
    [
      "使い切ったプレイ",
      exhaustedSession,
      { elapsedMs: 20_000, guessCount: KOTOBA_ATE_GUESS_LIMIT },
    ],
  ])("%s の時間と入れた回数を進み具合にすること", (_, session, expected) => {
    const progress = createKotobaAtePlayAttemptProgress(session, 41_000);

    expect(progress).toEqual(expected);
  });
});
