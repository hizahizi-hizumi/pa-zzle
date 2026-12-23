import { difficultyLevels } from "@/games/difficulty";
import { TENTS_GENERATOR_VERSION } from "@/games/tents/problem/problem";
import {
  findTentsPoolEntry,
  findTentsPoolProblemFeatures,
  listTentsPoolEntries,
  listTentsPoolProblemIds,
  toTentsPooledProblem,
  toTentsPoolIdentity,
} from "@/games/tents/problem/problem-pool";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  const entries = difficulties.flatMap(listTentsPoolEntries);

  test("レベルが上がるほど盤面が狭くならないこと", () => {
    const sizes = difficulties.map((difficulty) =>
      Math.min(
        ...listTentsPoolEntries(difficulty).map(
          (entry) => toTentsPooledProblem(entry).problem.board.size,
        ),
      ),
    );

    expect(sizes).toEqual([...sizes].sort((left, right) => left - right));
  });

  test("どの問題も、記法に書いた答えでクリアになること", () => {
    const solved = entries.map(([, encodedLayout]) => {
      const { board, solution } = parseTentsSolvedLayout(
        encodedLayout.split("/"),
      );
      return isTentsSolved(board, solution);
    });

    expect(solved).toEqual(entries.map(() => true));
  });

  test("全難易度を通して同じ問題 ID を含まないこと", () => {
    const problemIds = difficulties.flatMap(listTentsPoolProblemIds);

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});

describe("toTentsPooledProblem", () => {
  test("盤面と、盤面の一辺を条件にした identity と、木の数を数えた作業の量を返すこと", () => {
    const pooled = toTentsPooledProblem(["seed", "TA./.../AT."]);

    expect(pooled).toEqual({
      problem: { board: parseTentsSolvedLayout(["TA.", "...", "AT."]).board },
      identity: {
        generatorVersion: TENTS_GENERATOR_VERSION,
        seed: "seed",
        conditions: { size: 3 },
      },
      workload: { treeCount: 2 },
    });
  });
});

describe("findTentsPoolEntry", () => {
  const [entry] = listTentsPoolEntries("1");
  const identity = entry ? toTentsPoolIdentity(entry) : null;

  test("問題集の identity から同じ問題を引くこと", () => {
    const result = identity ? findTentsPoolEntry(identity) : null;

    expect(result).toBe(entry);
  });

  test("盤面の大きさが違う identity からは引かないこと", () => {
    const result = identity
      ? findTentsPoolEntry({ ...identity, conditions: { size: 6 } })
      : entry;

    expect(result).toBeNull();
  });
});

describe("findTentsPoolProblemFeatures", () => {
  const [problemId] = listTentsPoolProblemIds("1");

  test("盤面の一辺と木の数を返すこと", () => {
    const features = findTentsPoolProblemFeatures("1", problemId ?? "");

    expect(features).toEqual({ size: 7, treeCount: 9 });
  });

  test("別の難易度の問題 ID には null を返すこと", () => {
    const features = findTentsPoolProblemFeatures("2", problemId ?? "");

    expect(features).toBeNull();
  });
});
