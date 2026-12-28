import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import featureReference from "@/games/lights-off/problem/feature-reference.json";
import { listLightsOffMinimumSolutions } from "@/games/lights-off/problem/generation/minimum-solutions";
import {
  findLightsOffPoolProblemFeatures,
  listLightsOffPoolEntries,
  listLightsOffPoolProblemIds,
  readLightsOffProblemFeatures,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listLightsOffPoolEntries(id).map(toLightsOffPooledProblem),
);

describe("toLightsOffPooledProblem", () => {
  test("答えのマスを押してできる明かりを、始めの明かりにすること", () => {
    const { problem, identity, minimumPressCount, workload } =
      toLightsOffPooledProblem([
        "----#-/--.#--/--##-#/-#----/-.----/------",
        4,
        9,
        21,
      ]);

    expect(problem).toEqual({
      board: { size: 6, holeCellIndices: [8, 25] },
      initialLights: parseLightsOffGrid([
        "----##",
        "--.--#",
        "---#-#",
        "##-#-#",
        "-.----",
        "------",
      ]).flags,
    });
    expect(identity).toEqual({
      generatorVersion: "1",
      seed: "----#-/--.#--/--##-#/-#----/-.----/------",
      conditions: { size: 6, holeCount: 2, pressCount: 6 },
    });
    expect(minimumPressCount).toBe(6);
    expect(workload).toEqual({
      stepCount: 4,
      heaviestStepCost: 9,
      totalCost: 21,
    });
  });

  test("全問の最少の数が、同じ明かりを消せるすべての押し方の中の最少で、その押し方が1通りであること", () => {
    const solved = pooledProblems.map(({ problem }) =>
      listLightsOffMinimumSolutions(problem.board, problem.initialLights).map(
        (presses) => listFlaggedLightsOffCells(presses).length,
      ),
    );

    expect(solved).toEqual(
      pooledProblems.map(({ minimumPressCount }) => [minimumPressCount]),
    );
  });
});

describe("readLightsOffProblemFeatures", () => {
  // 期待値は導入調査の調査コードが書き出した値（feature-reference.json の source）。
  test.each(featureReference.cases)(
    "調査の期待値と、大きさ・明かり・孤立した明かり・穴の数が一致すること（$lights）",
    ({ lights, ...expected }) => {
      const { board, flags } = parseLightsOffGrid(lights.split("/"));

      const features = readLightsOffProblemFeatures({
        board,
        initialLights: flags,
      });

      expect(features).toEqual(expected);
    },
  );
});

describe("findLightsOffPoolProblemFeatures", () => {
  const { problem, identity } = toLightsOffPooledProblem(
    listLightsOffPoolEntries("1")[0]!,
  );
  const problemId = createProblemId(identity);

  test("その ID の問題の特徴を返すこと", () => {
    const features = findLightsOffPoolProblemFeatures("1", problemId);

    expect(features).toEqual(readLightsOffProblemFeatures(problem));
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findLightsOffPoolProblemFeatures(difficulty, unknownId);

      expect(features).toBeNull();
    },
  );
});

describe("listLightsOffPoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listLightsOffPoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
