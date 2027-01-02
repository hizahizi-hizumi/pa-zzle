import type {
  WadoKaichinContinuations,
  WadoKaichinWordLinks,
} from "@/games/wado-kaichin/problem/generation/word-links";
import {
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

/** レベルの分類に使う特徴。「続く字」は、まわりの漢字1つから、人の頭に浮かびそうな熟語で続く真ん中の字。 */
export type WadoKaichinLevelFeatures = {
  /** 続く字をよく使う熟語の順に思い浮かべたとき、答えが何番目に出るか。4つの漢字のうち、いちばん早い順番。 */
  earliestRank: number;
  /** 2番目に早い順番。 */
  secondRank: number;
  /** 続く字の数の、4つの漢字での最小。 */
  fewestContinuationCount: number;
  /** ちょうど2つの漢字と熟語になる、答えではない字の数。 */
  twoPlaceDecoyCount: number;
};

/** 分布を見るだけで、分類には使わない特徴。 */
type WadoKaichinObservedFeatures = {
  /** 続く字がいちばん少ない漢字での、答えの順番。 */
  narrowestRank: number;
  /** ちょうど3つの漢字と熟語になる字の数。 */
  threePlaceDecoyCount: number;
  /** 漢字2つの組のうち、両方に続く字が2つ以上ある組の数。 */
  undecidedPairCount: number;
};

export type WadoKaichinDifficultyFeatures = WadoKaichinLevelFeatures &
  WadoKaichinObservedFeatures;

/**
 * `invalid` は、同じ漢字が2か所にあるか、答えが1字に決まらない問題。
 * `unsupported` は、答えの熟語が、思い浮かべる順を並べた一覧に無い問題。
 */
export type WadoKaichinDifficultyAnalysis =
  | {
      status: "analyzed";
      answer: string;
      features: WadoKaichinDifficultyFeatures;
    }
  | { status: "unsupported" }
  | { status: "invalid" };

export type WadoKaichinAnalysisWords = {
  /** 答えが1字に決まるかを確かめる言葉。認める熟語に、見慣れない熟語も足したもの。 */
  possible: WadoKaichinWordLinks;
  /** 人の頭に浮かびそうな熟語。よく使う順に並べる。 */
  recalled: WadoKaichinWordLinks;
};

function listContinuations(
  surroundings: WadoKaichinSurroundings,
  { getContinuations }: WadoKaichinWordLinks,
): WadoKaichinContinuations[] {
  return wadoKaichinPlaces.map((place) =>
    getContinuations(place, surroundings[place]),
  );
}

function listAnswers(
  surroundings: WadoKaichinSurroundings,
  possible: WadoKaichinWordLinks,
): string[] {
  const [first = new Map<string, number>(), ...rest] = listContinuations(
    surroundings,
    possible,
  );
  return [...first.keys()].filter((kanji) =>
    rest.every((continuations) => continuations.has(kanji)),
  );
}

function countMatchingPlaces(
  everyContinuations: readonly WadoKaichinContinuations[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const continuations of everyContinuations) {
    for (const kanji of continuations.keys()) {
      counts.set(kanji, (counts.get(kanji) ?? 0) + 1);
    }
  }
  return counts;
}

function countUndecidedPairs(
  everyContinuations: readonly WadoKaichinContinuations[],
): number {
  return everyContinuations
    .flatMap((left, index) =>
      everyContinuations
        .slice(index + 1)
        .map((right) => [left, right] as const),
    )
    .filter(
      ([left, right]) =>
        [...left.keys()].filter((kanji) => right.has(kanji)).length > 1,
    ).length;
}

export function analyzeWadoKaichinDifficulty(
  surroundings: WadoKaichinSurroundings,
  { possible, recalled }: WadoKaichinAnalysisWords,
): WadoKaichinDifficultyAnalysis {
  if (new Set(Object.values(surroundings)).size !== wadoKaichinPlaces.length) {
    return { status: "invalid" };
  }
  const [answer, ...otherAnswers] = listAnswers(surroundings, possible);
  if (answer === undefined || otherAnswers.length > 0) {
    return { status: "invalid" };
  }
  const everyContinuations = listContinuations(surroundings, recalled);
  const clues = everyContinuations.flatMap((continuations) => {
    const rank = continuations.get(answer);
    return rank === undefined ? [] : [{ count: continuations.size, rank }];
  });
  if (clues.length !== wadoKaichinPlaces.length) {
    return { status: "unsupported" };
  }

  const [earliestRank = 0, secondRank = 0] = clues
    .map(({ rank }) => rank)
    .sort((left, right) => left - right);
  const narrowest = clues.reduce((best, clue) =>
    clue.count < best.count ||
    (clue.count === best.count && clue.rank < best.rank)
      ? clue
      : best,
  );
  const matchCounts = [...countMatchingPlaces(everyContinuations).values()];
  return {
    status: "analyzed",
    answer,
    features: {
      earliestRank,
      secondRank,
      fewestContinuationCount: narrowest.count,
      twoPlaceDecoyCount: matchCounts.filter((count) => count === 2).length,
      narrowestRank: narrowest.rank,
      threePlaceDecoyCount: matchCounts.filter((count) => count === 3).length,
      undecidedPairCount: countUndecidedPairs(everyContinuations),
    },
  };
}
