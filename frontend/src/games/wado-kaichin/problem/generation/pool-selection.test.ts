import { difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type { WadoKaichinPoolCandidate } from "@/games/wado-kaichin/problem/generation/pool-candidates";
import {
  arrangeWadoKaichinProblems,
  chooseWadoKaichinProblems,
  getWadoKaichinClueKey,
  listWadoKaichinKanjiTriples,
  listWadoKaichinProblemWords,
  mixWadoKaichinPlaces,
  type WadoKaichinCandidatesByLevel,
  wadoKaichinPoolCounts,
  wadoKaichinSameAnswerLimits,
} from "@/games/wado-kaichin/problem/generation/pool-selection";

const features = {
  earliestRank: 1,
  secondRank: 1,
  fewestContinuationCount: 2,
  twoPlaceDecoyCount: 0,
};

function getKanji(index: number): string {
  return String.fromCodePoint(0x4e00 + index);
}

/** 答えごとに、まわりの漢字をいくつか使い回す候補を作る。 */
function createCandidates(answerIndex: number): WadoKaichinPoolCandidate[] {
  const around = Array.from({ length: 24 }, (_, index) =>
    getKanji(1_000 + answerIndex * 24 + index),
  );
  return around.slice(0, 20).map((left, index) => ({
    answer: getKanji(answerIndex),
    surroundings: {
      left,
      top: around[index + 1]!,
      right: around[index + 2]!,
      bottom: around[index + 3]!,
    },
    features,
  }));
}

describe("chooseWadoKaichinProblems", () => {
  const sameCandidates = Array.from({ length: 260 }, (_, index) =>
    createCandidates(index),
  );
  const candidatesByLevel = Object.fromEntries(
    difficultyLevels.map(({ id }) => [id, sameCandidates]),
  ) as unknown as WadoKaichinCandidatesByLevel;
  const chosen = chooseWadoKaichinProblems(
    candidatesByLevel,
    createProblemSeededRandom("choose"),
  );
  const levels = Object.entries(chosen) as [
    WadoKaichinDifficulty,
    WadoKaichinPoolCandidate[],
  ][];

  test("どのレベルも、決めた数だけ選ぶこと", () => {
    const counts = Object.fromEntries(
      levels.map(([difficulty, problems]) => [difficulty, problems.length]),
    );

    expect(counts).toEqual(wadoKaichinPoolCounts);
  });

  test("1つのレベルに、同じ答えを決めた数より多く出さないこと", () => {
    const excessiveAnswers = levels.flatMap(([difficulty, problems]) =>
      [...Map.groupBy(problems, ({ answer }) => answer)]
        .filter(
          ([, { length }]) => length > wadoKaichinSameAnswerLimits[difficulty],
        )
        .map(([answer]) => [difficulty, answer]),
    );

    expect(excessiveAnswers).toEqual([]);
  });

  test("まわりの漢字が3つ重なる問題を、全体で出さないこと", () => {
    const triples = levels
      .flatMap(([, problems]) => problems)
      .flatMap(listWadoKaichinKanjiTriples);

    expect(new Set(triples).size).toBe(triples.length);
  });

  test("同じ漢字と同じ答えの組を、全体で2回出さないこと", () => {
    const clueKeys = levels
      .flatMap(([, problems]) => problems)
      .flatMap((problem) =>
        listWadoKaichinProblemWords(problem).map((word) =>
          getWadoKaichinClueKey(word, problem.answer),
        ),
      );

    expect(new Set(clueKeys).size).toBe(clueKeys.length);
  });
});

describe("arrangeWadoKaichinProblems", () => {
  const problems = Array.from({ length: 60 }, (_, index) => ({
    // 最後の2問は、答えが同じ。
    answer: getKanji(Math.min(index, 58)),
    surroundings: {
      // 5問ずつ同じ漢字が見え、30問目からの答えは前の問題に見えている。
      left: getKanji(500 + (index % 12)),
      top: getKanji(600 + index),
      right: getKanji(index < 30 ? 30 + index : 700 + index),
      bottom: getKanji(800 + index),
    },
  }));
  const arranged = arrangeWadoKaichinProblems(
    problems,
    createProblemSeededRandom("arrange"),
  );

  test("同じ漢字が見える問題、片方の答えがもう片方に見える問題、答えが同じ問題を、5つ先まで置かないこと", () => {
    const nearbyPairs = arranged.flatMap((left, index) =>
      arranged.slice(index + 1, index + 6).map((right) => [left, right]),
    );
    const clashing = nearbyPairs.filter((pair) => {
      const shown = pair.flatMap(({ surroundings }) =>
        Object.values(surroundings),
      );
      return (
        new Set(shown).size < shown.length ||
        pair.some(({ answer }) => shown.includes(answer)) ||
        pair[0]!.answer === pair[1]!.answer
      );
    });

    expect(clashing).toEqual([]);
  });

  test("渡した問題を、過不足なく並べること", () => {
    const answers = arranged.map(({ answer }) => answer).toSorted();

    expect(answers).toEqual(problems.map(({ answer }) => answer).toSorted());
  });
});

describe("mixWadoKaichinPlaces", () => {
  test("左と上、右と下の中だけで入れ替えること", () => {
    const random = createProblemSeededRandom("mix");
    const mixed = Array.from({ length: 40 }, () =>
      Object.values(
        mixWadoKaichinPlaces(
          { left: "決", top: "限", right: "住", bottom: "着" },
          random,
        ),
      ).join(""),
    );

    expect(new Set(mixed)).toEqual(
      new Set(["決限住着", "限決住着", "決限着住", "限決着住"]),
    );
  });
});
