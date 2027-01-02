import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  findRopeUntanglePoolProblemFeatures,
  listRopeUntanglePoolEntries,
  listRopeUntanglePoolProblemIds,
  readRopeUntangleProblemFeatures,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listRopeUntanglePoolEntries(id).map(toRopeUntanglePooledProblem),
);

describe("toRopeUntanglePooledProblem", () => {
  const encodedArrangement = "13:1c-24-03-6b-59-8a:ab";
  const { board, ropes } = parseRopeUntangleArrangement(encodedArrangement);

  test("書いてある盤を始めの盤にし、解く作業と読みの量を添えること", () => {
    const pooled = toRopeUntanglePooledProblem([encodedArrangement, 6, 3, 2]);

    expect(pooled).toEqual({
      problem: { board, initialRopes: ropes },
      identity: {
        generatorVersion: "1",
        seed: encodedArrangement,
        conditions: { holeCount: 13, ropeCount: 6, pinnedEndCount: 2 },
      },
      workload: {
        minimumMoveCount: 6,
        lookaheadMoveCount: 3,
        setAsideMoveCount: 2,
      },
    });
  });

  test("始めから解けている盤を問題にしないこと", () => {
    const act = () => toRopeUntanglePooledProblem(["6:01-23:", 1, 1, 0]);

    expect(act).toThrow(RangeError);
  });
});

describe("readRopeUntangleProblemFeatures", () => {
  const { board, ropes } = parseRopeUntangleArrangement("10:05-27-34:4");

  test("ロープ・重なり・動かせない端を数えること", () => {
    const features = readRopeUntangleProblemFeatures({
      board,
      initialRopes: ropes,
    });

    expect(features).toEqual({
      ropeCount: 3,
      crossingCount: 1,
      pinnedEndCount: 1,
    });
  });
});

describe("findRopeUntanglePoolProblemFeatures", () => {
  const { problem, identity } = toRopeUntanglePooledProblem(
    listRopeUntanglePoolEntries("1")[0]!,
  );
  const problemId = createProblemId(identity);

  test("その ID の問題の特徴を返すこと", () => {
    const features = findRopeUntanglePoolProblemFeatures("1", problemId);

    expect(features).toEqual(readRopeUntangleProblemFeatures(problem));
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findRopeUntanglePoolProblemFeatures(
        difficulty,
        unknownId,
      );

      expect(features).toBeNull();
    },
  );
});

describe("listRopeUntanglePoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listRopeUntanglePoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
