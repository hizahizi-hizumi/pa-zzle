import reference from "@/games/solitaire/problem/generation/research-reference.json";
import { replaySolitaireSolution } from "@/games/solitaire/problem/generation/solution-replay";
import { findSolitaireSolution } from "@/games/solitaire/problem/generation/solution-search";
import type { SolitaireProblem } from "@/games/solitaire/problem/problem";

describe("replaySolitaireSolution", () => {
  // 調査コード solitaire_difficulty.py の deal(seed) のうち、段 T が1・2・3 で解き筋が見つかる配り方の代表。
  const sampledSeeds = new Set([3, 170, 53]);
  const solved = reference.cases.flatMap(({ seed, columns, stock }) => {
    if (!sampledSeeds.has(seed)) {
      return [];
    }
    const problem: SolitaireProblem = { columns, stock };
    const path = findSolitaireSolution(problem);
    return path === null ? [] : [{ seed, problem, path }];
  });
  const cases = solved.map(
    ({ seed, problem, path }) => [seed, problem, path] as const,
  );
  const [first] = solved;
  const withoutFirstMove = first!.path.slice(1);
  const withoutLastMove = first!.path.slice(0, -1);

  test.each(cases)(
    "deal(%s) の解き筋を遊ぶ画面の規則で打ち直すと、52枚を組札に置けること",
    (_, problem, path) => {
      const replayed = replaySolitaireSolution(problem, path);

      expect(replayed).toBe(true);
    },
  );

  test("最初の手を抜いた解き筋は、打てない手があるので通らないこと", () => {
    const replayed = replaySolitaireSolution(first!.problem, withoutFirstMove);

    expect(replayed).toBe(false);
  });

  test("最後の手を抜いた解き筋は、組札が52枚にならないので通らないこと", () => {
    const replayed = replaySolitaireSolution(first!.problem, withoutLastMove);

    expect(replayed).toBe(false);
  });
});
