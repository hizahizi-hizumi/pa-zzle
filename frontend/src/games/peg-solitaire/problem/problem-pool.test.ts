import { difficultyLevels } from "@/games/difficulty";
import {
  findPegSolitairePoolEntryByProblemId,
  findPegSolitairePoolProblemFeatures,
  listPegSolitairePoolEntries,
  listPegSolitairePoolProblemIds,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";
import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import {
  isPegSolitaireCleared,
  listPegSolitaireJumps,
} from "@/games/peg-solitaire/puzzle/rules";
import { applyPegSolitaireJump } from "@/games/peg-solitaire/puzzle/transitions";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listPegSolitairePoolEntries(id).map(toPegSolitairePooledProblem),
);

function canClear(
  pegs: PegSolitairePegs,
  triedPegs = new Set<string>(),
): boolean {
  const key = pegs.map(Number).join("");
  if (triedPegs.has(key)) {
    return false;
  }
  triedPegs.add(key);
  return (
    isPegSolitaireCleared(pegs) ||
    listPegSolitaireJumps(pegSolitaireCrossBoard, pegs).some((jump) =>
      canClear(applyPegSolitaireJump(pegs, jump), triedPegs),
    )
  );
}

describe("問題集", () => {
  test("どのレベルにも問題があること", () => {
    const counts = difficultyLevels.map(
      ({ id }) => listPegSolitairePoolProblemIds(id).length,
    );

    expect(Math.min(...counts)).toBeGreaterThan(0);
  });

  test("どの問題も、十字の33穴の盤で始まること", () => {
    const boards = pooledProblems.map(({ problem }) => problem.board);

    expect(boards).toEqual(pooledProblems.map(() => pegSolitaireCrossBoard));
  });

  test("どの問題も、最後の1つまで跳べること", () => {
    const unclearableSeeds = pooledProblems
      .filter(({ problem }) => !canClear(problem.initialPegs))
      .map(({ identity }) => identity.seed);

    expect(unclearableSeeds).toEqual([]);
  });
});

describe("toPegSolitairePooledProblem", () => {
  test("始めの並びの文字列を identity の seed にし、ペグの数と読む量を問題の量にすること", () => {
    const [entry] = listPegSolitairePoolEntries("3");

    const { identity, workload } = toPegSolitairePooledProblem(entry!);

    expect(identity).toEqual({
      generatorVersion: "1",
      seed: entry![0],
      conditions: { pegCount: 10 },
    });
    expect(workload).toEqual({ pegCount: 10, readPositionCount: 9 });
  });
});

describe("findPegSolitairePoolEntryByProblemId", () => {
  const [problemId] = listPegSolitairePoolProblemIds("2");

  test("そのレベルの問題だけを返すこと", () => {
    const found = findPegSolitairePoolEntryByProblemId("2", problemId!);
    const foundInOtherLevel = findPegSolitairePoolEntryByProblemId(
      "3",
      problemId!,
    );

    expect(found).toBe(listPegSolitairePoolEntries("2")[0]);
    expect(foundInOtherLevel).toBeNull();
  });
});

describe("findPegSolitairePoolProblemFeatures", () => {
  const [problemId] = listPegSolitairePoolProblemIds("3");

  test("始めのペグの数と、上下左右につながったまとまりの数を返すこと", () => {
    const features = findPegSolitairePoolProblemFeatures("3", problemId!);

    expect(features).toEqual({ pegCount: 10, clusterCount: 1 });
  });

  test("問題集に無い問題には null を返すこと", () => {
    const features = findPegSolitairePoolProblemFeatures("3", "unknown");

    expect(features).toBeNull();
  });
});
