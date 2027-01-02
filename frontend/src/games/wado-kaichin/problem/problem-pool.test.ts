import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import { findWadoKaichinLevel } from "@/games/wado-kaichin/difficulty";
import dictionaryJson from "@/games/wado-kaichin/problem/dictionary.json";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";
import {
  findWadoKaichinPoolEntry,
  findWadoKaichinPoolProblemFeatures,
  getWadoKaichinPoolLevelFeatures,
  listWadoKaichinPoolEntries,
  listWadoKaichinPoolProblemIds,
  toWadoKaichinPooledProblem,
} from "@/games/wado-kaichin/problem/problem-pool";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const dictionary = createWadoKaichinDictionary(dictionaryJson);
  const allKanji = [
    ...new Set(dictionaryJson.readings.flatMap((line) => [...line])),
  ].filter((character) => /\p{Script=Han}/u.test(character));
  const entries = difficulties.flatMap(listWadoKaichinPoolEntries);

  test("どの問題も、4つとも熟語になる常用漢字がちょうど1字であること", () => {
    const answerCounts = entries.map((entry) => {
      const { surroundings } = toWadoKaichinPooledProblem(entry).problem;
      return allKanji.filter((kanji) =>
        isWadoKaichinSolved(
          listWadoKaichinMatchedPlaces(surroundings, kanji, dictionary),
        ),
      ).length;
    });

    expect(answerCounts.length).toBeGreaterThan(0);
    expect(answerCounts.filter((count) => count !== 1)).toEqual([]);
  });

  test("どの問題も、持っている特徴で分けたレベルに入っていること", () => {
    const misplaced = difficulties.flatMap((difficulty) =>
      listWadoKaichinPoolEntries(difficulty).filter(
        (entry) =>
          findWadoKaichinLevel(getWadoKaichinPoolLevelFeatures(entry)) !==
          difficulty,
      ),
    );

    expect(misplaced).toEqual([]);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listWadoKaichinPoolProblemIds);

    expect(new Set(problemIds).size).toBe(entries.length);
  });
});

describe("toWadoKaichinPooledProblem", () => {
  test("まわりの漢字と、答えの思いつきにくさを取り出すこと", () => {
    const pooled = toWadoKaichinPooledProblem(["決限住着", 1, 2, 4, 6, 3]);

    expect(pooled).toMatchObject({
      problem: {
        surroundings: { left: "決", top: "限", right: "住", bottom: "着" },
      },
      workload: { earliestRank: 2, secondRank: 4, fewestContinuationCount: 6 },
    });
  });
});

describe("findWadoKaichinPoolEntry", () => {
  const [entry] = listWadoKaichinPoolEntries("3");

  test("問題の identity から、問題集の項目を引くこと", () => {
    const found = findWadoKaichinPoolEntry(
      toWadoKaichinPooledProblem(entry!).identity,
    );

    expect(found).toBe(entry);
  });

  test("問題集に無い漢字の組には null を返すこと", () => {
    const found = findWadoKaichinPoolEntry(
      createWadoKaichinProblemIdentity({
        surroundings: { left: "一", top: "二", right: "三", bottom: "四" },
      }),
    );

    expect(found).toBeNull();
  });
});

describe("findWadoKaichinPoolProblemFeatures", () => {
  const [entry] = listWadoKaichinPoolEntries("3");
  const problemId = createProblemId(
    toWadoKaichinPooledProblem(entry!).identity,
  );

  test.each([
    [
      "10画以上の漢字の数を返すこと",
      problemId,
      { manyStrokeKanjiCount: entry![1] },
    ],
    ["問題集に無い問題 ID には null を返すこと", "unknown", null],
  ])("%s", (_, id, expected) => {
    const features = findWadoKaichinPoolProblemFeatures("3", id);

    expect(features).toEqual(expected);
  });
});
