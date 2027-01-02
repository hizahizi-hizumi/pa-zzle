import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  TangramDifficultyAnalysis,
  TangramSilhouetteView,
} from "@/games/tangram/problem/difficulty-analysis";
import type { TangramReading } from "@/games/tangram/problem/generation/silhouette-reader";

export type TangramDifficulty = DifficultyLevel;

type ReadingRange = { stage: NumericRange; weight: NumericRange };

/** 長さの単位は、いちばん小さい三角形の短い辺。 */
type TangramLevelCombination = {
  /** 影の角だけを見て先を追う読み。`beyond-reach` は、見落とさずにもっと先まで追う人でも決まらないこと。 */
  cornerReading: ReadingRange | "beyond-reach";
  /** 影の辺の長さとピースの辺も見比べる読み。 */
  sideReading: ReadingRange;
  /** 手当たりしだいに置く人の誤りの数。角から試すのと大きいピースから試すのの、少ないほう。7 で7枚を1回置き直す分になる。 */
  mistakeCount: NumericRange;
  unanchoredPieceCount: NumericRange;
  nearMissRatio: NumericRange;
  shortestEdge: NumericRange;
  requiresMixedSideFamilies: boolean;
};

function exactly(value: number): NumericRange {
  return { minimum: value, maximum: value };
}

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

function between(minimum: number, maximum: number): NumericRange {
  return { minimum, maximum };
}

/**
 * レベルごとに採る範囲。隣のレベルとは重ね、当たるうち最も上のレベルにする。
 * 分け方の理由は docs/パズル/導入調査/タングラム/タングラム難易度.md §4.2。境界は人間の実プレイで確かめる前の暫定値。
 */
export const tangramLevelCombinations = {
  "1": {
    cornerReading: { stage: exactly(1), weight: between(1, 6) },
    sideReading: { stage: between(0, 1), weight: between(0, 6) },
    mistakeCount: between(1, 7),
    unanchoredPieceCount: exactly(0),
    nearMissRatio: exactly(0),
    shortestEdge: atLeast(0.55),
    requiresMixedSideFamilies: false,
  },
  "2": {
    cornerReading: { stage: between(1, 2), weight: between(4, 14) },
    sideReading: { stage: between(1, 2), weight: between(2, 14) },
    mistakeCount: between(5, 14),
    unanchoredPieceCount: between(0, 1),
    nearMissRatio: between(0, 1),
    shortestEdge: atLeast(0.4),
    requiresMixedSideFamilies: false,
  },
  "3": {
    cornerReading: { stage: between(2, 3), weight: between(10, 24) },
    sideReading: { stage: between(1, 3), weight: between(4, 24) },
    mistakeCount: between(10, 21),
    unanchoredPieceCount: between(0, 1),
    nearMissRatio: between(0, 1),
    shortestEdge: atLeast(0.4),
    requiresMixedSideFamilies: false,
  },
  "4": {
    cornerReading: { stage: exactly(4), weight: between(10, 84) },
    sideReading: { stage: between(2, 3), weight: between(6, 24) },
    mistakeCount: between(15, 30),
    unanchoredPieceCount: between(0, 1),
    nearMissRatio: between(0, 1),
    shortestEdge: atLeast(0.4),
    requiresMixedSideFamilies: false,
  },
  "5": {
    cornerReading: "beyond-reach",
    sideReading: { stage: between(2, 3), weight: between(12, 40) },
    mistakeCount: between(21, 70),
    unanchoredPieceCount: between(0, 1),
    nearMissRatio: between(0, 1),
    shortestEdge: atLeast(0.4),
    requiresMixedSideFamilies: true,
  },
} as const satisfies Record<TangramDifficulty, TangramLevelCombination>;

/** 1か所を絞るのと、解き終わるまでに、頭の中で置くピースの数の上限。これを超える読みは、人には続かないとみなす。 */
const READABLE_SPOT_WEIGHT = 40;
const READABLE_TOTAL_WEIGHT = 84;

/** どのレベルも同じ読み方で求めた、問題の向きでの特徴。 */
export type TangramAssessedFeatures = Readonly<{
  cornerCount: number;
  solutionCount: number;
  /** 角だけを見る読みで決まらなければ `null`。 */
  cornerReadingWeight: number | null;
  sideReadingWeight: number;
  mistakeCount: number;
}>;

export type TangramDifficultyAssessment = DifficultyAssessment<{
  classified: { features: TangramAssessedFeatures };
  /** `view-dependent` は、影を回すか裏返すとレベルが変わること。 */
  outOfRange: { reason: "unlisted-combination" | "view-dependent" };
  unsupported: NoAssessmentDetail;
  invalid: never;
}>;

function isReadable({
  unreadPieceCount,
  heaviestSpotWeight,
  totalWeight,
}: TangramReading): boolean {
  return (
    unreadPieceCount === 0 &&
    heaviestSpotWeight <= READABLE_SPOT_WEIGHT &&
    totalWeight <= READABLE_TOTAL_WEIGHT
  );
}

function matchesReading(
  reading: TangramReading,
  { stage, weight }: ReadingRange,
): boolean {
  return (
    isReadable(reading) &&
    reading.deepestStage !== null &&
    isInNumericRange(reading.deepestStage, stage) &&
    isInNumericRange(reading.totalWeight, weight)
  );
}

type ViewAssessment =
  | {
      status: "classified";
      difficulty: TangramDifficulty;
      features: TangramAssessedFeatures;
    }
  | { status: "unlisted-combination" | "unsupported" };

const levelsFromHighest = difficultyLevels.map(({ id }) => id).toReversed();

/** 軽い特徴から比べ、どのレベルにも当たらないと分かったら、重い読みを求めない。 */
function assessView(view: TangramSilhouetteView | null): ViewAssessment {
  if (view === null) {
    return { status: "unsupported" };
  }
  const shapeMatches = levelsFromHighest.filter((difficulty) => {
    const combination = tangramLevelCombinations[difficulty];
    return (
      isInNumericRange(view.shortestEdge, combination.shortestEdge) &&
      isInNumericRange(
        view.unanchoredPieceCount,
        combination.unanchoredPieceCount,
      ) &&
      isInNumericRange(view.nearMissRatio, combination.nearMissRatio) &&
      (view.mixesSideFamilies || !combination.requiresMixedSideFamilies)
    );
  });
  if (shapeMatches.length === 0) {
    return { status: "unlisted-combination" };
  }
  const cornerReading = view.readCorners();
  if (cornerReading === null) {
    return { status: "unsupported" };
  }
  const isCornerReadable = isReadable(cornerReading);
  const keenReading = isCornerReadable ? cornerReading : view.readKeenly();
  if (keenReading === null) {
    return { status: "unsupported" };
  }
  const isBeyondReach = !isReadable(keenReading);
  const cornerMatches = shapeMatches.filter((difficulty) => {
    const range: TangramLevelCombination["cornerReading"] =
      tangramLevelCombinations[difficulty].cornerReading;
    return range === "beyond-reach"
      ? isBeyondReach
      : matchesReading(cornerReading, range);
  });
  if (cornerMatches.length === 0) {
    return { status: "unlisted-combination" };
  }
  const sideReading = view.readSides();
  if (sideReading === null || !isReadable(sideReading)) {
    return { status: "unsupported" };
  }
  const sideMatches = cornerMatches.filter((difficulty) =>
    matchesReading(
      sideReading,
      tangramLevelCombinations[difficulty].sideReading,
    ),
  );
  if (sideMatches.length === 0) {
    return { status: "unlisted-combination" };
  }
  const mistakes = view.estimateMistakes();
  if (mistakes === null) {
    return { status: "unsupported" };
  }
  const mistakeCount = Math.min(
    mistakes.fromTightestCorner,
    mistakes.fromLargestPiece,
  );
  const difficulty = sideMatches.find((id) =>
    isInNumericRange(mistakeCount, tangramLevelCombinations[id].mistakeCount),
  );
  return difficulty === undefined
    ? { status: "unlisted-combination" }
    : {
        status: "classified",
        difficulty,
        features: {
          cornerCount: view.cornerCount,
          solutionCount: view.solutionCount,
          cornerReadingWeight: isCornerReadable
            ? cornerReading.totalWeight
            : null,
          sideReadingWeight: sideReading.totalWeight,
          mistakeCount,
        },
      };
}

/** 影をどの向きで見ても同じレベルになる問題だけを、そのレベルとする。 */
export function assessTangramDifficulty({
  openViews,
}: TangramDifficultyAnalysis): TangramDifficultyAssessment {
  let first: Extract<ViewAssessment, { status: "classified" }> | null = null;
  for (const view of openViews()) {
    const assessment = assessView(view);
    if (first === null) {
      if (assessment.status !== "classified") {
        return assessment.status === "unsupported"
          ? { status: "unsupported" }
          : { status: "out-of-range", reason: "unlisted-combination" };
      }
      first = assessment;
    } else if (
      assessment.status !== "classified" ||
      assessment.difficulty !== first.difficulty
    ) {
      return { status: "out-of-range", reason: "view-dependent" };
    }
  }
  if (first === null) {
    throw new Error("Tangram silhouette must have a view");
  }
  return first;
}
