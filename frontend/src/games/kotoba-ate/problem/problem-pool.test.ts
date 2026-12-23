import { readFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  findKotobaAtePoolEntryByProblemId,
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolEntries,
  listKotobaAtePoolProblemIds,
  measureKotobaAteProblemFeatures,
} from "@/games/kotoba-ate/problem/problem-pool";
import { KOTOBA_ATE_GUESS_LIMIT } from "@/games/kotoba-ate/puzzle/rules";

const entries = difficultyLevels.flatMap(({ id }) =>
  listKotobaAtePoolEntries(id),
);

describe("listKotobaAtePoolEntries", () => {
  const acceptedWords = decodeKotobaAteAcceptedWords(
    readFileSync(new URL("./accepted-words.txt", import.meta.url), "utf8"),
  );

  test("どの問題も成り立つこと", () => {
    const act = () => entries.forEach(assertKotobaAteProblem);

    expect(act).not.toThrow();
  });

  test("最初の1語と答えを入力で受け付けること", () => {
    const unacceptedWords = entries
      .flatMap(({ opener, answer }) => [opener, answer])
      .filter((word) => !acceptedWords.has(word));

    expect(unacceptedWords).toEqual([]);
  });

  test("目安の回数が、入れられる回数に収まること", () => {
    const targetGuessCounts = entries.map(
      ({ targetGuessCount }) => targetGuessCount,
    );

    expect(Math.min(...targetGuessCounts)).toBeGreaterThan(0);
    expect(Math.max(...targetGuessCounts)).toBeLessThanOrEqual(
      KOTOBA_ATE_GUESS_LIMIT,
    );
  });

  test("同じ言葉を2つの問題の答えにしないこと", () => {
    const answers = new Set(entries.map(({ answer }) => answer));

    expect(answers.size).toBe(entries.length);
  });
});

describe("findKotobaAtePoolEntryByProblemId", () => {
  const [entry] = listKotobaAtePoolEntries("1");
  const [problemId] = listKotobaAtePoolProblemIds("1");

  test("問題 ID の問題を、その難易度の問題集からだけ返すこと", () => {
    const found = (["1", "2"] as const).map((difficulty) =>
      findKotobaAtePoolEntryByProblemId(difficulty, problemId!),
    );

    expect(found).toEqual([entry, null]);
  });
});

describe("measureKotobaAteProblemFeatures", () => {
  test("最初の1語のうち、入っている文字と場所も合う文字を数えること", () => {
    const features = measureKotobaAteProblemFeatures({
      opener: "しょうとう",
      answer: "しゅくじょ",
    });

    expect(features).toEqual({ includedKanaCount: 2, exactKanaCount: 1 });
  });
});

describe("findKotobaAtePoolProblemFeatures", () => {
  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findKotobaAtePoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
