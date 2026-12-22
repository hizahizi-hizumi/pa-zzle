import { difficultyLevels } from "@/games/difficulty";
import { nurikabeLevelCombinations } from "@/games/nurikabe/difficulty";
import {
  NURIKABE_GENERATOR_VERSION,
  type NurikabeProblemIdentity,
} from "@/games/nurikabe/problem/problem";
import {
  _private,
  encodeNurikabePoolEntry,
  findNurikabePoolEntry,
  findNurikabePoolEntryByProblemId,
  findNurikabePoolProblemFeatures,
  listNurikabePoolEntries,
  listNurikabePoolProblemIds,
  toNurikabePooledProblem,
  toNurikabePoolIdentity,
} from "@/games/nurikabe/problem/problem-pool";
import featureReference from "@/games/nurikabe/problem/research-feature-reference.json";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("listNurikabePoolEntries", () => {
  test.each(difficulties)(
    "難易度 %s に500問あり、どれもそのレベルが許す大きさの、海のマスが残る問題として読めること",
    (difficulty) => {
      const entries = listNurikabePoolEntries(difficulty);
      const { minimum, maximum } =
        nurikabeLevelCombinations[difficulty].boardSize;

      const sizes = entries.map(
        (entry) => toNurikabePooledProblem(entry).problem.width,
      );

      expect(entries).toHaveLength(500);
      expect(sizes.every((size) => minimum <= size && size <= maximum)).toBe(
        true,
      );
    },
  );

  test("全難易度を通して同じ identity を含まないこと", () => {
    const seeds = difficulties.flatMap((difficulty) =>
      listNurikabePoolEntries(difficulty).map(
        (entry) => toNurikabePoolIdentity(entry).seed,
      ),
    );

    expect(new Set(seeds).size).toBe(seeds.length);
  });
});

describe("encodeNurikabePoolEntry", () => {
  const entry = listNurikabePoolEntries("3")[0]!;

  const { problem, workload } = toNurikabePooledProblem(entry);

  test("問題集の項目から読んだ問題を、同じ項目に書き戻すこと", () => {
    const encoded = encodeNurikabePoolEntry(problem, workload);

    expect(encoded).toEqual(entry);
  });
});

describe("toNurikabePoolIdentity", () => {
  test("盤の文字列を seed にし、盤の大きさを条件にすること", () => {
    const identity = toNurikabePoolIdentity([3, 2, "2.....", 2, 0]);

    expect(identity).toEqual({
      generatorVersion: NURIKABE_GENERATOR_VERSION,
      seed: "2.....",
      conditions: { width: 3, height: 2 },
    });
  });
});

describe("findNurikabePoolEntry", () => {
  const entry = listNurikabePoolEntries("5")[0]!;
  const identity = toNurikabePoolIdentity(entry);

  test("問題集の identity から項目を引くこと", () => {
    const found = findNurikabePoolEntry(identity);

    expect(found).toBe(entry);
  });

  const unknownIdentities = [
    ["生成器の版が違う", { ...identity, generatorVersion: "1" }],
    ["盤の大きさが違う", { ...identity, conditions: { width: 9, height: 9 } }],
    ["問題集に無い盤", { ...identity, seed: "not-in-pool" }],
  ] as const;

  test.each(unknownIdentities)(
    "%s identity には null を返すこと",
    (_, value) => {
      const found = findNurikabePoolEntry(value as NurikabeProblemIdentity);

      expect(found).toBeNull();
    },
  );
});

describe("findNurikabePoolEntryByProblemId", () => {
  const [problemId = ""] = listNurikabePoolProblemIds("2");

  test("その難易度の問題集の ID から項目を引くこと", () => {
    const entry = findNurikabePoolEntryByProblemId("2", problemId);

    expect(entry).toBe(listNurikabePoolEntries("2")[0]);
  });

  test("別の難易度の ID には null を返すこと", () => {
    const entry = findNurikabePoolEntryByProblemId("3", problemId);

    expect(entry).toBeNull();
  });
});

describe("findNurikabePoolProblemFeatures", () => {
  const [problemId = ""] = listNurikabePoolProblemIds("4");
  const entry = listNurikabePoolEntries("4")[0]!;
  const { problem } = toNurikabePooledProblem(entry);

  test("盤の幅と高さと、いちばん大きい数字を返すこと", () => {
    const features = findNurikabePoolProblemFeatures("4", problemId);

    expect(features).toEqual({
      width: problem.width,
      height: problem.height,
      maximumClue: Math.max(...problem.clues.map((clue) => clue ?? 0)),
    });
  });

  test.each(difficulties)(
    "難易度 %s の問題集で、最大の島が4マスの問題を7割以下にすること",
    (difficulty) => {
      const values = listNurikabePoolProblemIds(difficulty).map(
        (id) => findNurikabePoolProblemFeatures(difficulty, id)?.maximumClue,
      );
      const share =
        values.filter((value) => value === 4).length / values.length;

      expect(share).toBeLessThanOrEqual(0.7);
    },
  );

  test("問題集に無い ID には null を返すこと", () => {
    const features = findNurikabePoolProblemFeatures("4", "unknown");

    expect(features).toBeNull();
  });
});

describe("getNurikabePoolEntryFeatures", () => {
  const { getNurikabePoolEntryFeatures } = _private;
  const cases = featureReference.cases.map(
    ({ seed, width, height, clues, features }) => {
      const clueByCell = new Map(clues.map(([cell, clue]) => [cell, clue]));
      const rows = Array.from({ length: height }, (_, row) =>
        Array.from({ length: width }, (_, column) => {
          const clue = clueByCell.get(row * width + column);
          return clue === undefined ? "." : clue.toString(36);
        }).join(""),
      );
      return [
        seed,
        encodeNurikabePoolEntry(parseNurikabeClueRows(rows), {
          roundCount: 1,
          hardRoundCount: 0,
        }),
        {
          width: features.board_size.columns,
          height: features.board_size.rows,
          maximumClue: features.max_clue,
        },
      ] as const;
    },
  );

  test.each(cases)(
    "導入調査の図鑑の資料の盤 %s から、調査コードと同じ盤面と最大の島を求めること",
    (_, entry, expected) => {
      const features = getNurikabePoolEntryFeatures(entry);

      expect(features).toEqual(expected);
    },
  );
});
