import { listLineConnectGenerationConditions } from "@/games/line-connect/difficulty";
import { generateLineConnectProblem } from "@/games/line-connect/problem/generator";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";
import {
  listLineConnectPoolEntries,
  toLineConnectPooledProblem,
} from "@/games/line-connect/problem/problem-pool";

const identity: LineConnectProblemIdentity = {
  generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
  seed: "generator",
  conditions: {
    width: 6,
    height: 7,
    lineCount: 5,
    readingDepthLimit: 6,
    deepeningStepCount: 0,
  },
};

describe("generateLineConnectProblem", () => {
  test("条件どおりの大きさと線の本数で、読んで解ける問題を作ること", () => {
    const result = generateLineConnectProblem(identity);

    expect(result).toMatchObject({
      status: "generated",
      problem: { board: { width: 6, height: 7 } },
      difficultyAnalysis: { status: "analyzed", cellCount: 42, lineCount: 5 },
    });
  });

  test("線の番号を、盤面を左上から読んで丸が先に出てくる順に付けること", () => {
    const result = generateLineConnectProblem(identity);
    const pairs =
      result.status === "generated" ? result.problem.board.pairs : [];

    expect(pairs.every(([first, second]) => first < second)).toBe(true);
    expect(pairs).toEqual(pairs.toSorted(([left], [right]) => left - right));
  });

  test("同じ identity から同じ問題を作ること", () => {
    const results = [0, 1].map(() => generateLineConnectProblem(identity));

    expect(results[0]).toEqual(results[1]);
  });

  test.each(["1", "2", "3", "4", "5"] as const)(
    "レベル %s の問題集の問題を、identity から作り直せること",
    (difficulty) => {
      const [entry] = listLineConnectPoolEntries(difficulty);
      const pooled = toLineConnectPooledProblem(entry!);

      const result = generateLineConnectProblem(pooled.identity);

      expect(result).toMatchObject({
        status: "generated",
        problem: pooled.problem,
      });
    },
  );

  test("知らない版の identity を拒むこと", () => {
    const act = () =>
      generateLineConnectProblem({
        ...identity,
        generatorVersion: "unknown",
      } as never);

    expect(act).toThrow("Unsupported Line Connect generator version");
  });

  test("手詰まりを深くする条件で、読んで解ける問題を作ること", () => {
    const conditions = listLineConnectGenerationConditions("5")[0]!;

    const result = generateLineConnectProblem({ ...identity, conditions });

    expect(result).toMatchObject({
      status: "generated",
      difficultyAnalysis: { status: "analyzed" },
    });
  });
});
