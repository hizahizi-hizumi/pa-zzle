import { createMatchstickPoolCandidate } from "@/games/matchstick/problem/generation/equation-similarity";
import {
  areMatchstickProblemsTooSimilar,
  getProblemKey,
  selectMatchstickPool,
} from "@/games/matchstick/problem/generation/pool-selection";
import {
  evaluateMatchstickCandidate,
  listWrongMatchstickEquations,
} from "@/games/matchstick/problem/generator";

function listCandidates(equations: readonly string[], moveLimit: 1 | 2) {
  return equations.flatMap((equation) => {
    const result = evaluateMatchstickCandidate(equation, moveLimit);
    return result.status === "accepted"
      ? [createMatchstickPoolCandidate(result.candidate)]
      : [];
  });
}

describe("areMatchstickProblemsTooSimilar", () => {
  const similarCases = [
    ["答えの式が同じ", "4+5=0", "4+5=6", true],
    ["始めの式が1字違いで、字の変わり方が同じ", "2+3=3", "2+3=7", true],
    ["字の変わり方も答えも違う", "1-1=8", "9-1=5", false],
  ] as const;

  test.each(similarCases)(
    "%s2問が似ているかを見分けること",
    (_, left, right, expected) => {
      const [first, second] = [left, right].map(
        (equation) => listCandidates([equation], 1)[0]!,
      );

      const similar = areMatchstickProblemsTooSimilar(first!, second!);

      expect(similar).toBe(expected);
    },
  );
});

describe("selectMatchstickPool", () => {
  const candidates = listCandidates(listWrongMatchstickEquations("d.d=d"), 1);
  const countPerLevel = 10;

  test("変わる字の数の割合を守り、似た問題と入れ替えただけの問題を入れずに選ぶこと", () => {
    const selected = selectMatchstickPool(candidates, countPerLevel, [])["1"];

    const similarPairs = selected.flatMap((left, index) =>
      selected
        .slice(index + 1)
        .filter((right) => areMatchstickProblemsTooSimilar(left, right)),
    );
    const oneChangeCount = selected.filter(
      ({ changes }) => changes.length === 1,
    ).length;
    expect(selected).toHaveLength(countPerLevel);
    expect(oneChangeCount).toBe(countPerLevel / 2);
    expect(similarPairs).toEqual([]);
    expect(new Set(selected.map(getProblemKey)).size).toBe(countPerLevel);
  });

  test("例と同じ始めの式と、左右を入れ替えたものも含めて同じ答えの式の問題を、選ばないこと", () => {
    const [example] = selectMatchstickPool(candidates, countPerLevel, [])["1"];
    const { startEquation, answerEquation, answerKey } = example!;
    const swappedAnswer = answerEquation.split("=").reverse().join("=");

    const selected = selectMatchstickPool(candidates, countPerLevel, [
      { startEquation, answerEquation: swappedAnswer },
    ])["1"];

    expect(selected.map((candidate) => candidate.answerKey)).not.toContain(
      answerKey,
    );
  });

  test("候補の並びが違っても、同じ問題を同じ順に選ぶこと", () => {
    const selected = selectMatchstickPool(candidates, countPerLevel, []);

    const reselected = selectMatchstickPool(
      candidates.toReversed(),
      countPerLevel,
      [],
    );

    expect(reselected).toEqual(selected);
  });
});
