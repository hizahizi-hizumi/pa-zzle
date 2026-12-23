import { readFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import { findKotobaAteLevel } from "@/games/kotoba-ate/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import researchCases from "@/games/kotoba-ate/problem/generation/research-feature-cases.json";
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

  test.each(difficultyLevels)("$label に200問を持つこと", ({ id }) => {
    const levelEntries = listKotobaAtePoolEntries(id);

    expect(levelEntries).toHaveLength(200);
  });

  test("答えも最初の1語も、ほかの問題と重ねないこと", () => {
    const answers = new Set(entries.map(({ answer }) => answer));
    const openers = new Set(entries.map(({ opener }) => opener));

    expect(answers.size).toBe(entries.length);
    expect(openers.size).toBe(entries.length);
  });

  test("残る言葉と似た言葉の数が、そのレベルの範囲に入ること", () => {
    const levels = difficultyLevels.map(({ id }) => [
      ...new Set(listKotobaAtePoolEntries(id).map(findKotobaAteLevel)),
    ]);

    expect(levels).toEqual(difficultyLevels.map(({ id }) => [id]));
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
  test("期待値の組のすべてで、最初の1語の入っている文字と場所も合う文字の数が一致すること", () => {
    const cases = researchCases.cases as [string, string, number, number][];

    const features = cases.map(([opener, answer]) =>
      measureKotobaAteProblemFeatures({ opener, answer }),
    );

    expect(features).toEqual(
      cases.map(([opener, , includedKanaCount, exactKanaCount]) => ({
        opener,
        includedKanaCount,
        exactKanaCount,
      })),
    );
  });
});

describe("findKotobaAtePoolProblemFeatures", () => {
  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findKotobaAtePoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
