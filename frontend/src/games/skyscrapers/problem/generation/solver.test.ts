import reference from "@/games/skyscrapers/problem/generation/difficulty-reference.json";
import { listSkyscrapersSolutions } from "@/games/skyscrapers/problem/generation/solver";

const noClues4 = Array.from({ length: 16 }, () => 0);

describe("listSkyscrapersSolutions", () => {
  // 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）。
  test.each(reference.cases)(
    "調査の候補 $id の答えの数と街が一致すること",
    ({ clues, answer, solutionCount }) => {
      const solutions = listSkyscrapersSolutions(Array.from(clues, Number), 2);

      expect(solutions).toHaveLength(solutionCount);
      expect(solutions[0]?.join("")).toBe(answer);
    },
  );

  test("外の数字が無ければ、どの行・列にも同じ高さの無い街を全部数えること", () => {
    const solutions = listSkyscrapersSolutions(
      noClues4,
      Number.POSITIVE_INFINITY,
    );

    expect(solutions).toHaveLength(576);
  });

  test("上限の数で止めること", () => {
    const solutions = listSkyscrapersSolutions(noClues4, 2);

    expect(solutions).toHaveLength(2);
  });

  test("満たせない外の数字には何も返さないこと", () => {
    const solutions = listSkyscrapersSolutions([1, 1, ...noClues4.slice(2)], 2);

    expect(solutions).toEqual([]);
  });
});
