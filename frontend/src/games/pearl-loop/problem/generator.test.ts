import { countPearlLoopSolutions } from "@/games/pearl-loop/problem/generation/exact-solver";
import {
  createPearlLoopProblemIdentity,
  generatePearlLoopProblem,
} from "@/games/pearl-loop/problem/generator";
import type { PearlLoopProblemIdentity } from "@/games/pearl-loop/problem/problem";

describe("generatePearlLoopProblem", () => {
  const candidateNumbers = Array.from(
    { length: 12 },
    (_, index) => 20_000_000 + index,
  );

  function generateAll() {
    return candidateNumbers.map((candidateNumber) =>
      generatePearlLoopProblem(createPearlLoopProblemIdentity(candidateNumber)),
    );
  }

  const results = generateAll();

  test("同じ identity からは同じ結果を作ること", () => {
    const regenerated = generateAll();

    expect(regenerated).toEqual(results);
  });

  test("できた問題は答えが1つで、白と黒の真珠を2つ以上ずつ持つこと", () => {
    const boards = results.flatMap((result) =>
      result.status === "generated" ? [result.problem.board] : [],
    );

    const checks = boards.map((board) => ({
      solutionCount: countPearlLoopSolutions(board),
      hasBothColors: (["white", "black"] as const).every(
        (color) => board.pearls.filter((pearl) => pearl === color).length >= 2,
      ),
    }));

    expect(boards.length).toBeGreaterThan(0);
    expect(checks).toEqual(
      boards.map(() => ({ solutionCount: 1, hasBothColors: true })),
    );
  });

  const identity = createPearlLoopProblemIdentity(20_000_000);

  test.each([
    ["別の生成器の版", { ...identity, generatorVersion: "0" }],
    [
      "候補番号と合わない広さ",
      { ...identity, conditions: { columns: 8, rows: 8 } },
    ],
  ])("%sの identity を拒むこと", (_, invalid) => {
    const act = () =>
      generatePearlLoopProblem(invalid as PearlLoopProblemIdentity);

    expect(act).toThrow();
  });

  test("どのレベルの番号でもない候補番号を拒むこと", () => {
    const act = () => createPearlLoopProblemIdentity(1);

    expect(act).toThrow(RangeError);
  });
});
