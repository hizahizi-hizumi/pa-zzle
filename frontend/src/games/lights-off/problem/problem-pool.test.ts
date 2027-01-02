import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  getLightsOffMinimumPressCount,
  getLightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import {
  decodeLightsOffSolution,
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
    const { problem, identity, minimumPressCount, checkedCellCount } =
      toLightsOffPooledProblem([
        "----#-/---#--/--##-#/-#----/------/------",
        21,
      ]);

    expect(problem).toEqual({
      board: { size: 6, holeCellIndices: [] },
      initialLights: parseLightsOffGrid([
        "----##",
        "-----#",
        "---#-#",
        "##-#-#",
        "-#----",
        "------",
      ]).flags,
    });
    expect(identity).toEqual({
      generatorVersion: "1",
      seed: "----#-/---#--/--##-#/-#----/------/------",
      conditions: { size: 6, pressCount: 6 },
    });
    expect(minimumPressCount).toBe(6);
    expect(checkedCellCount).toBe(21);
  });

  test("全問の最短の手数が、同じ明かりを消せるすべての押し方の中の最小であること", () => {
    const shortest = pooledProblems.map(({ problem, identity }) =>
      getLightsOffMinimumPressCount(
        getLightsOffReadingBoard(problem.board),
        listFlaggedLightsOffCells(decodeLightsOffSolution(identity.seed).flags),
      ),
    );

    expect(shortest).toEqual(
      pooledProblems.map(({ minimumPressCount }) => minimumPressCount),
    );
  });
});

describe("readLightsOffProblemFeatures", () => {
  const { board, flags } = parseLightsOffGrid(["--#", "###", "--#"]);

  test("盤面の大きさと、点いている明かりの数を数えること", () => {
    const features = readLightsOffProblemFeatures({
      board,
      initialLights: flags,
    });

    expect(features).toEqual({ size: 3, lightCount: 5 });
  });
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
