import { readFileSync } from "node:fs";
import { difficultyLevels } from "@/games/difficulty";
import {
  findKotobaAteLevel,
  kotobaAteLevelCriteria,
} from "@/games/kotoba-ate/difficulty";
import { parseKotobaAteAnswerWords } from "@/games/kotoba-ate/problem/generation/answer-words";
import { kotobaAteGuideWords } from "@/games/kotoba-ate/problem/guide-examples";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  findKotobaAtePoolEntryByProblemId,
  findKotobaAtePoolProblemFeatures,
  listKotobaAtePoolEntries,
  listKotobaAtePoolProblemIds,
} from "@/games/kotoba-ate/problem/problem-pool";
import { getKotobaAteKanaForms } from "@/games/kotoba-ate/puzzle/kana";

const levelEntries = difficultyLevels.map(
  ({ id }) => [id, listKotobaAtePoolEntries(id)] as const,
);
const entries = levelEntries.flatMap(([, poolEntries]) => poolEntries);

describe("listKotobaAtePoolEntries", () => {
  const spellingByWord = new Map(
    Object.values(kotobaAteLevelCriteria).flatMap(({ wordLength }) =>
      parseKotobaAteAnswerWords(
        readFileSync(
          new URL(
            `./generation/answer-words-${wordLength}.tsv`,
            import.meta.url,
          ),
          "utf8",
        ),
        wordLength,
      ).map(({ word, spelling }) => [word, spelling] as const),
    ),
  );

  test("どの問題も成り立つこと", () => {
    const act = () => entries.forEach(assertKotobaAteProblem);

    expect(act).not.toThrow();
  });

  test.each(levelEntries)("レベル %s に200問を持つこと", (_, poolEntries) => {
    const { length } = poolEntries;

    expect(length).toBe(200);
  });

  test.each(levelEntries)(
    "レベル %s の問題の文字数と開く場所が、どれもそのレベルのものであること",
    (level, poolEntries) => {
      const foundLevels = new Set(poolEntries.map(findKotobaAteLevel));

      expect(foundLevels).toEqual(new Set([level]));
    },
  );

  test("1回押すだけで入る文字だけを開けること", () => {
    const openedKana = entries.map(
      ({ answer, openedIndex }) => answer[openedIndex]!,
    );
    const otherKana = openedKana.filter(
      (kana) => kana === "ー" || getKotobaAteKanaForms(kana)[0] !== kana,
    );

    expect(otherKana).toEqual([]);
  });

  test("遊び方とチュートリアルで見せる言葉を使わないこと", () => {
    const guideWords = entries
      .map(({ answer }) => answer)
      .filter((word) => kotobaAteGuideWords.has(word));

    expect(guideWords).toEqual([]);
  });

  test("答えを、ほかの問題と重ねないこと", () => {
    const answers = new Set(entries.map(({ answer }) => answer));

    expect(answers.size).toBe(entries.length);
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

describe("findKotobaAtePoolProblemFeatures", () => {
  const [entry] = listKotobaAtePoolEntries("3");
  const [problemId] = listKotobaAtePoolProblemIds("3");

  test("始めから開いている場所と文字だけを返すこと", () => {
    const features = findKotobaAtePoolProblemFeatures("3", problemId!);

    expect(features).toEqual({
      openedIndex: entry!.openedIndex,
      openedKana: entry!.answer[entry!.openedIndex],
    });
  });

  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findKotobaAtePoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
