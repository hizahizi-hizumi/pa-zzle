import { difficultyLevels } from "@/games/difficulty";
import { FLEET_PUZZLE_GENERATOR_VERSION } from "@/games/fleet-puzzle/problem/problem";
import {
  findFleetPuzzlePoolEntry,
  findFleetPuzzlePoolProblemFeatures,
  listFleetPuzzlePoolEntries,
  listFleetPuzzlePoolProblemIds,
  toFleetPuzzlePooledProblem,
} from "@/games/fleet-puzzle/problem/problem-pool";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listFleetPuzzlePoolEntries(difficulty).map(toFleetPuzzlePooledProblem),
  );

  test("どのレベルにも問題があること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts.every((count) => count > 0)).toBe(true);
  });

  test("全問題が、今の生成器の版で、生成条件の大きさの盤面であること", () => {
    const mismatched = pooledByDifficulty
      .flat()
      .filter(
        ({ problem, identity }) =>
          problem.board.size !== identity.conditions.size ||
          identity.generatorVersion !== FLEET_PUZZLE_GENERATOR_VERSION,
      );

    expect(mismatched).toEqual([]);
  });

  test("レベルが上がるほど盤面が狭くならないこと", () => {
    const sizes = pooledByDifficulty.map((pooled) =>
      Math.min(...pooled.map(({ problem }) => problem.board.size)),
    );

    expect(sizes).toEqual([...sizes].sort((left, right) => left - right));
  });
});

describe("toFleetPuzzlePooledProblem", () => {
  test("候補番号と盤面から、identity と作業の量を求めること", () => {
    const { identity, workload } = toFleetPuzzlePooledProblem([
      1000000,
      "6x6|322111|401311|213202|............~.......L...............",
    ]);

    expect(identity).toEqual({
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "1000000",
      conditions: { size: 6 },
    });
    expect(workload).toEqual({ hiddenCellCount: 34 });
  });

  test("提供していない大きさの盤面を拒否すること", () => {
    const act = () =>
      toFleetPuzzlePooledProblem([1000000, "3x3|21|201|210|L........"]);

    expect(act).toThrow(RangeError);
  });
});

describe("findFleetPuzzlePoolEntry", () => {
  const [entry] = listFleetPuzzlePoolEntries("3");

  test("identity から同じ問題を引くこと", () => {
    const found =
      entry &&
      findFleetPuzzlePoolEntry(toFleetPuzzlePooledProblem(entry).identity);

    expect(found).toBe(entry);
  });

  test("問題集に無い identity には null を返すこと", () => {
    const found = findFleetPuzzlePoolEntry({
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "missing",
      conditions: { size: 6 },
    });

    expect(found).toBeNull();
  });
});

describe("findFleetPuzzlePoolProblemFeatures", () => {
  const [problemId] = listFleetPuzzlePoolProblemIds("5");

  test("盤面の大きさを返すこと", () => {
    const features = findFleetPuzzlePoolProblemFeatures("5", problemId ?? "");

    expect(features).toEqual({ size: 10 });
  });

  test("その難易度に無い問題には null を返すこと", () => {
    const features = findFleetPuzzlePoolProblemFeatures("4", problemId ?? "");

    expect(features).toBeNull();
  });
});
