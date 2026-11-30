import { difficultyLevels } from "@/games/difficulty";
import { findSolitaireSolution } from "@/games/solitaire/problem/difficulty-analysis";
import { measureSolitaireSolutionWorkload } from "@/games/solitaire/problem/generation/solution-workload";
import {
  dealSolitaireProblem,
  SOLITAIRE_GENERATOR_VERSION,
} from "@/games/solitaire/problem/problem";
import {
  _private,
  findSolitairePoolEntryByProblemId,
  findSolitairePoolProblemFeatures,
  listSolitairePoolEntries,
  listSolitairePoolProblemIds,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import problemPoolJson from "@/games/solitaire/problem/problem-pool.json";
import featureReference from "@/games/solitaire/problem/research-feature-reference.json";
import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";

const { parseSolitaireCard } = cardPrivate;

const { measureSolitaireProblemFeatures } = _private;

const difficulties = difficultyLevels.map(({ id }) => id);

function parseCards(text: string) {
  return text.split(" ").map((card) => parseSolitaireCard(card)!);
}

describe("同梱の問題集", () => {
  const dealtShape = {
    columnLengths: [1, 2, 3, 4, 5, 6, 7],
    stockLength: 24,
    distinctCardCount: 52,
  };

  test("今の生成器の版で作った問題集であること", () => {
    const { generatorVersion } = problemPoolJson;

    expect(generatorVersion).toBe(SOLITAIRE_GENERATOR_VERSION);
  });

  test.each(difficulties)(
    "レベル %s の問題が500問あり、候補番号の小さい順に並ぶこと",
    (difficulty) => {
      const candidates = listSolitairePoolEntries(difficulty).map(
        ([candidate]) => candidate,
      );

      expect(candidates).toHaveLength(500);
      expect(candidates).toEqual(
        [...new Set(candidates)].sort((left, right) => left - right),
      );
    },
  );

  test("1つの候補番号が2つのレベルに入らないこと", () => {
    const candidates = difficulties
      .flatMap(listSolitairePoolEntries)
      .map(([candidate]) => candidate);

    const unique = new Set(candidates);

    expect(unique.size).toBe(candidates.length);
  });

  describe("レベル1〜5 の先頭の問題", () => {
    const entries = difficulties.map(
      (difficulty) => listSolitairePoolEntries(difficulty)[0]!,
    );
    const expected = entries.map(
      (entry) => restoreSolitairePoolEntry(entry).workload,
    );

    test("作業の量が、解き筋を見つけ直して数えた量と同じであること", () => {
      const measured = entries.map(([candidate]) => {
        const solution = findSolitaireSolution(
          dealSolitaireProblem(String(candidate)),
        );
        return solution && measureSolitaireSolutionWorkload(solution);
      });

      expect(measured).toEqual(expected);
    });
  });

  test.each(difficulties)(
    "レベル %s の問題がどれも、列に1〜7枚と山札24枚で52枚を1回ずつ配った問題として復元できること",
    (difficulty) => {
      const entries = listSolitairePoolEntries(difficulty);

      const shapes = entries.map((entry) => {
        const { columns, stock } = restoreSolitairePoolEntry(entry).problem;
        return {
          columnLengths: columns.map((column) => column.length),
          stockLength: stock.length,
          distinctCardCount: new Set([...columns.flat(), ...stock]).size,
        };
      });

      expect(shapes).toEqual(entries.map(() => dealtShape));
    },
  );
});

describe("listSolitairePoolProblemIds", () => {
  test.each(difficulties)(
    "レベル %s の問題 ID でそのレベルの問題を引けること",
    (difficulty) => {
      const problemIds = listSolitairePoolProblemIds(difficulty);

      const entries = problemIds.map((problemId) =>
        findSolitairePoolEntryByProblemId(difficulty, problemId),
      );

      expect(entries).toEqual(listSolitairePoolEntries(difficulty));
    },
  );

  test("全レベルを通して問題 ID が重ならないこと", () => {
    const problemIds = difficulties.flatMap(listSolitairePoolProblemIds);

    const unique = new Set(problemIds);

    expect(unique.size).toBe(problemIds.length);
  });
});

describe("findSolitairePoolEntryByProblemId", () => {
  const [problemId] = listSolitairePoolProblemIds("1");
  const cases = [
    ["別のレベルの問題 ID", "2", problemId!],
    ["問題集に無い問題 ID", "1", "0000000000"],
  ] as const;

  test.each(cases)("%s には null を返すこと", (_, difficulty, id) => {
    const entry = findSolitairePoolEntryByProblemId(difficulty, id);

    expect(entry).toBeNull();
  });
});

describe("findSolitairePoolProblemFeatures", () => {
  const [problemId] = listSolitairePoolProblemIds("3");
  const [entry] = listSolitairePoolEntries("3");
  const expected = measureSolitaireProblemFeatures(
    restoreSolitairePoolEntry(entry!).problem,
  );

  test("問題集の1問の特徴を、その候補番号から配り直した列から数えること", () => {
    const features = findSolitairePoolProblemFeatures("3", problemId!);

    expect(features).toEqual(expected);
  });

  test("問題集に無い問題 ID には null を返すこと", () => {
    const features = findSolitairePoolProblemFeatures("1", "0000000000");

    expect(features).toBeNull();
  });
});

describe("measureSolitaireProblemFeatures", () => {
  // 列4 は A が2枚あり、一番奥の A より手前に3枚。列5 は K が2枚あり、一番手前の K より奥に3枚。
  // 列6 は A より手前に2枚。列7 は一番奥が A、一番手前が K で、A より手前と K より奥にどちらも6枚。
  const problem = {
    columns: [
      parseCards("2S"),
      parseCards("3S 4S"),
      parseCards("5S 6S 7S"),
      parseCards("AS 2H AH 3H"),
      parseCards("KS 4H 5H KH 6H"),
      parseCards("7H 8H 9H AD 10H JH"),
      parseCards("AC 2D 3D 4D 5D 6D KD"),
    ],
    stock: [],
  };

  test("列ごとに、一番奥の A より手前の札と、一番手前の K より奥の札を数えて足すこと", () => {
    const features = measureSolitaireProblemFeatures(problem);

    expect(features).toEqual({
      cardsInFrontOfAce: 3 + 2 + 6,
      cardsBehindKing: 3 + 6,
    });
  });

  const cases = featureReference.cases.map(
    ({ seed, columns, features }) =>
      [
        seed,
        { columns: columns.map(parseCards), stock: [] },
        {
          cardsInFrontOfAce: features.card_above_ace,
          cardsBehindKing: features.card_below_king,
        },
      ] as const,
  );

  test.each(cases)(
    "導入調査の図鑑の資料の配り方 %s の列から、調査コードと同じ特徴を数えること",
    (_, dealt, expected) => {
      const features = measureSolitaireProblemFeatures(dealt);

      expect(features).toEqual(expected);
    },
  );
});
