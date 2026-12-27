import { difficultyLevels } from "@/games/difficulty";
import { FLEET_PUZZLE_GENERATOR_VERSION } from "@/games/fleet-puzzle/problem/problem";
import {
  findFleetPuzzlePoolEntry,
  findFleetPuzzlePoolProblemFeatures,
  listFleetPuzzlePoolEntries,
  listFleetPuzzlePoolProblemIds,
  readFleetPuzzleEncodedBoardFeatures,
  toFleetPuzzlePoolEntry,
  toFleetPuzzlePooledProblem,
  toFleetPuzzlePoolIdentity,
} from "@/games/fleet-puzzle/problem/problem-pool";
import problemPoolJson from "@/games/fleet-puzzle/problem/problem-pool.json";
import featureReference from "@/games/fleet-puzzle/problem/research-feature-reference.json";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const pooledByDifficulty = difficulties.map((difficulty) =>
    listFleetPuzzlePoolEntries(difficulty).map(toFleetPuzzlePooledProblem),
  );

  test("どのレベルも500問あること", () => {
    const counts = pooledByDifficulty.map((pooled) => pooled.length);

    expect(counts).toEqual([500, 500, 500, 500, 500]);
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listFleetPuzzlePoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });

  test("隣の問題と、大きさと船の一覧の組が必ず違うこと", () => {
    const repeated = pooledByDifficulty.flatMap((pooled) =>
      pooled.filter(({ identity }, index) => {
        const next = pooled[index + 1]?.identity.conditions;
        return (
          next?.size === identity.conditions.size &&
          next.fleet === identity.conditions.fleet
        );
      }),
    );

    expect(repeated).toEqual([]);
  });

  test("今の生成器の版で作った問題集であること", () => {
    const { generatorVersion } = problemPoolJson;

    expect(generatorVersion).toBe(FLEET_PUZZLE_GENERATOR_VERSION);
  });

  test("全問題が、生成条件の大きさの盤面であること", () => {
    const mismatched = pooledByDifficulty
      .flat()
      .filter(
        ({ problem, identity }) =>
          problem.board.size !== identity.conditions.size,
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

const entry = [
  1000000,
  "6x6|322111|401311|213202|............~.......L...............",
  "s",
  "1f",
  5,
  3,
  2,
  1,
] as const;

describe("toFleetPuzzlePooledProblem", () => {
  test("候補番号と盤面と符号から、identity と作業の量を求めること", () => {
    const { identity, workload } = toFleetPuzzlePooledProblem(entry);

    expect(identity).toEqual({
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "1000000",
      conditions: {
        size: 6,
        fleet: "322111",
        revealPolicy: "ship-first",
        hardestTier: "one-step-fleet",
      },
    });
    expect(workload).toEqual({
      hiddenCellCount: 34,
      stallCount: 5,
      fleetReadingCount: 3,
      lookaheadCount: 2,
      deepLookaheadCount: 1,
    });
  });

  test("提供していない大きさの盤面を拒否すること", () => {
    const act = () =>
      toFleetPuzzlePooledProblem([
        1000000,
        "3x3|21|201|210|L........",
        "a",
        "p",
        0,
        0,
        0,
        0,
      ]);

    expect(act).toThrow(RangeError);
  });
});

describe("toFleetPuzzlePoolEntry", () => {
  test("問題集の1問から求めた値を、同じ1問へ戻すこと", () => {
    const { problem, identity, workload } = toFleetPuzzlePooledProblem(entry);

    const result = toFleetPuzzlePoolEntry(identity, problem.board, workload);

    expect(result).toEqual(entry);
  });
});

describe("findFleetPuzzlePoolEntry", () => {
  const [firstEntry] = listFleetPuzzlePoolEntries("3");

  test("identity から同じ問題を引くこと", () => {
    const found =
      firstEntry &&
      findFleetPuzzlePoolEntry(toFleetPuzzlePoolIdentity(firstEntry));

    expect(found).toBe(firstEntry);
  });

  test("問題集に無い identity には null を返すこと", () => {
    const found = findFleetPuzzlePoolEntry({
      ...toFleetPuzzlePoolIdentity(entry),
      seed: "missing",
    });

    expect(found).toBeNull();
  });
});

describe("findFleetPuzzlePoolProblemFeatures", () => {
  const [problemId] = listFleetPuzzlePoolProblemIds("5");

  test("その問題の盤面の特徴を返すこと", () => {
    const [firstEntry] = listFleetPuzzlePoolEntries("5");
    const features = findFleetPuzzlePoolProblemFeatures("5", problemId ?? "");

    expect(features?.size).toBe(10);
    expect(features).toEqual(
      readFleetPuzzleEncodedBoardFeatures(firstEntry?.[1] ?? ""),
    );
  });

  test("その難易度に無い問題には null を返すこと", () => {
    const features = findFleetPuzzlePoolProblemFeatures("4", problemId ?? "");

    expect(features).toBeNull();
  });
});

describe("readFleetPuzzleEncodedBoardFeatures", () => {
  test.each(featureReference.cases)(
    "調査の期待値と、大きさ・見えている船のマス・0の行と列が一致すること（$board）",
    ({ board, ...expected }) => {
      const features = readFleetPuzzleEncodedBoardFeatures(board);

      expect(features).toEqual(expected);
    },
  );
});
