import { readFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import { classifyKotobaAteProblem } from "@/games/kotoba-ate/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { parseKotobaAteAnswerWords } from "@/games/kotoba-ate/problem/generation/answer-words";
import { createKotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";
import researchCases from "@/games/kotoba-ate/problem/generation/research-feature-cases.json";
import { kotobaAteGuideWords } from "@/games/kotoba-ate/problem/guide-examples";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  findKotobaAtePoolEntryByProblemId,
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolEntries,
  listKotobaAtePoolProblemIds,
  measureKotobaAteProblemFeatures,
} from "@/games/kotoba-ate/problem/problem-pool";

const entries = difficultyLevels.flatMap(({ id }) =>
  listKotobaAtePoolEntries(id),
);

describe("listKotobaAtePoolEntries", () => {
  const acceptedWords = decodeKotobaAteAcceptedWords(
    readFileSync(new URL("./accepted-words.txt", import.meta.url), "utf8"),
  );

  const answerWords = parseKotobaAteAnswerWords(
    readFileSync(
      new URL("./generation/answer-words.tsv", import.meta.url),
      "utf8",
    ),
  );
  const table = createKotobaAteMarkTable(answerWords.map(({ word }) => word));
  const spellingByWord = new Map(
    answerWords.map(({ word, spelling }) => [word, spelling]),
  );

  const assessments = entries.map((entry) =>
    classifyKotobaAteProblem(entry, table),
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

  test("遊び方とチュートリアルで見せる言葉を使わないこと", () => {
    const guideWords = entries
      .flatMap(({ opener, answer }) => [opener, answer])
      .filter((word) => kotobaAteGuideWords.has(word));

    expect(guideWords).toEqual([]);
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

  test("言葉から数え直したレベルと数が、回数以内に当て切れる問題として、持っている値と一致すること", () => {
    const recounted = assessments.map((assessment, index) =>
      assessment.status === "classified"
        ? {
            ...entries[index],
            ...assessment.features,
            level: assessment.difficulty,
          }
        : assessment,
    );

    expect(recounted).toEqual(
      difficultyLevels.flatMap(({ id }) =>
        listKotobaAtePoolEntries(id).map((entry) => ({
          ...entry,
          level: id,
          guaranteedGuessCount: expect.any(Number),
        })),
      ),
    );
  });

  test("答えの表記が、答えの一覧と一致すること", () => {
    const spellings = entries.map(({ answer }) => spellingByWord.get(answer));

    expect(spellings).toEqual(
      entries.map(({ answerSpelling }) => answerSpelling),
    );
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
