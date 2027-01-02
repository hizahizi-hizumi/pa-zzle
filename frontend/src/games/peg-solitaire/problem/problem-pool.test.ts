import { difficultyLevels } from "@/games/difficulty";
import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { pegSolitairePoolPlans } from "@/games/peg-solitaire/problem/generation/pool-rules";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { PEG_SOLITAIRE_GENERATOR_VERSION } from "@/games/peg-solitaire/problem/problem";
import {
  decodePegSolitairePegs,
  encodePegSolitairePegs,
  findPegSolitairePoolEntryByProblemId,
  findPegSolitairePoolProblemFeatures,
  listPegSolitairePoolEntries,
  listPegSolitairePoolProblemIds,
  type PegSolitaireProblemPoolEntry,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";
import problemPoolJson from "@/games/peg-solitaire/problem/problem-pool.json";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listPegSolitairePoolEntries(id).map(toPegSolitairePooledProblem),
);

describe("問題集", () => {
  test("今の生成器の版で作った問題集であること", () => {
    const { generatorVersion } = problemPoolJson;

    expect(generatorVersion).toBe(PEG_SOLITAIRE_GENERATOR_VERSION);
  });

  test("レベルごとに、決めた数の問題があること", () => {
    const counts = difficultyLevels.map(
      ({ id }) => listPegSolitairePoolProblemIds(id).length,
    );

    expect(counts).toEqual(
      difficultyLevels.map(({ id }) => pegSolitairePoolPlans[id].problemCount),
    );
  });

  test("どの問題の ID も、互いに異なること", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listPegSolitairePoolProblemIds(id),
    );

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });

  test("どの問題も、最後の1つまで跳べること", () => {
    const reader = createPositionReader();
    const unclearableSeeds = pooledProblems
      .filter(
        ({ problem }) =>
          !reader.isClearable(readPegPosition(problem.initialPegs)),
      )
      .map(({ identity }) => identity.seed);

    expect(unclearableSeeds).toEqual([]);
  });
});

describe("decodePegSolitairePegs", () => {
  test("行を / で区切った文字列から、十字の盤のペグの並びへ、もれなく往復すること", () => {
    const encoded = "..#/#../......#/###.#../..#..../.../#..";
    const pegs = decodePegSolitairePegs(encoded);

    const encodedAgain = encodePegSolitairePegs(pegs);

    expect(pegs).toEqual(
      parsePegSolitaireGrid([
        "  ..#  ",
        "  #..  ",
        "......#",
        "###.#..",
        "..#....",
        "  ...  ",
        "  #..  ",
      ]).pegs,
    );
    expect(encodedAgain).toBe(encoded);
  });
});

const entry: PegSolitaireProblemPoolEntry = [
  ".../.#./...#.../..#..../####.../.#./...",
  9,
];

describe("toPegSolitairePooledProblem", () => {
  test("始めの並びの文字列を identity の seed にし、ペグの数と読む量を問題の量にすること", () => {
    const { problem, identity, workload } = toPegSolitairePooledProblem(entry);

    expect(problem).toEqual({
      board: pegSolitaireCrossBoard,
      initialPegs: decodePegSolitairePegs(entry[0]),
    });
    expect(identity).toEqual({
      generatorVersion: "1",
      seed: entry[0],
      conditions: { pegCount: 8 },
    });
    expect(workload).toEqual({ pegCount: 8, readPositionCount: 9 });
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
  const problemIndex = listPegSolitairePoolEntries("3").findIndex(
    ([encodedPegs]) => encodedPegs === entry[0],
  );
  const problemId = listPegSolitairePoolProblemIds("3")[problemIndex]!;

  test("始めのペグの数と、上下左右につながったまとまりの数を返すこと", () => {
    const features = findPegSolitairePoolProblemFeatures("3", problemId);

    expect(features).toEqual({ pegCount: 8, clusterCount: 2 });
  });

  test("問題集に無い問題には null を返すこと", () => {
    const features = findPegSolitairePoolProblemFeatures("3", "unknown");

    expect(features).toBeNull();
  });
});
