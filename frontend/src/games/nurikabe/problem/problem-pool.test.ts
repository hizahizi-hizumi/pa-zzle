import { difficultyLevels } from "@/games/difficulty";
import {
  findNurikabePoolEntryByProblemId,
  findNurikabePoolProblemFeatures,
  listNurikabePoolEntries,
  listNurikabePoolProblemIds,
  toNurikabePooledProblem,
  toNurikabePoolIdentity,
} from "@/games/nurikabe/problem/problem-pool";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("listNurikabePoolEntries", () => {
  test.each(difficulties)(
    "難易度 %s に問題があり、どれも海のマスが残る問題として読めること",
    (difficulty) => {
      const entries = listNurikabePoolEntries(difficulty);

      function readAll() {
        return entries.map(toNurikabePooledProblem);
      }

      expect(entries.length).toBeGreaterThan(0);
      expect(readAll).not.toThrow();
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

describe("toNurikabePoolIdentity", () => {
  const [entry] = listNurikabePoolEntries("1");

  test("調査コードの seed と盤の大きさから identity を作ること", () => {
    const identity = entry ? toNurikabePoolIdentity(entry) : null;

    expect(identity).toEqual({
      generatorVersion: "1",
      seed: "nk-polishkeep-101",
      conditions: { width: 7, height: 7 },
    });
  });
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

  test("盤の幅と高さを返すこと", () => {
    const features = findNurikabePoolProblemFeatures("4", problemId);

    expect(features).toEqual({ width: 10, height: 10 });
  });

  test("問題集に無い ID には null を返すこと", () => {
    const features = findNurikabePoolProblemFeatures("4", "unknown");

    expect(features).toBeNull();
  });
});
