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
    expect(oneChangeCount).toBe(3);
    expect(similarPairs).toEqual([]);
    expect(new Set(selected.map(getProblemKey)).size).toBe(countPerLevel);
  });

  // 1組の中は、答えが同じ2問か、始めの式が1字違いで字の変わり方が同じ2問。
  const similarGroups = [
    ["3+3=0", "3+3=9"],
    ["2+3=3", "2+3=7"],
    ["3+1=8", "5+1=8"],
    ["1-1=8"],
    ["2-8=8"],
  ] as const;
  const unsteadyEquations = ["8-0=1", "5-3=8"];
  const smallCandidates = listCandidates(
    [...similarGroups.flat(), ...unsteadyEquations],
    1,
  );

  test("似た問題の組からは1問だけを、端の字の選び方でレベルが変わる問題は1問も選ばないこと", () => {
    const selected = selectMatchstickPool(smallCandidates, 5, [])["1"].map(
      ({ startEquation }) => startEquation,
    );

    const groupIndexes = selected.map((equation) =>
      similarGroups.findIndex((group) =>
        group.some((other) => other === equation),
      ),
    );
    expect(groupIndexes.toSorted()).toEqual([0, 1, 2, 3, 4]);
  });

  // 1つの字だけが変わる問題は、5が3になる2問と、0が6になる1問。
  const repeatedChangeCandidates = listCandidates(
    ["1-1=8", "2-8=8", "3+1=8", "0+1=8", "5-5=2", "6-5=3", "2+4=0"],
    1,
  );

  test("字の変わり方が重ならない問題から選ぶこと", () => {
    const selected = selectMatchstickPool(repeatedChangeCandidates, 5, [])["1"];

    const oneChangeKeys = selected
      .filter(({ changes }) => changes.length === 1)
      .map(({ changeKey }) => changeKey);
    expect(oneChangeKeys.toSorted()).toEqual(["06", "53"]);
  });

  test("選んだ問題を、図鑑の番号になる決まった順に並べること", () => {
    const selected = selectMatchstickPool(smallCandidates, 5, [])["1"];

    expect(selected.map(({ startEquation }) => startEquation)).toEqual([
      "1-1=8",
      "2+3=3",
      "3+3=0",
      "2-8=8",
      "5+1=8",
    ]);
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
