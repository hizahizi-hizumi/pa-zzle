import {
  type DifficultyAssessment,
  type DifficultyLevel,
  difficultyLevels,
  isInNumericRange,
  type NoAssessmentDetail,
  type NumericRange,
} from "@/games/difficulty";
import type {
  MagicSquareDifficultyAnalysis,
  MagicSquareReadingFeatures,
} from "@/games/magic-square/problem/difficulty-analysis";
import type { MagicSquareBoardSize } from "@/games/magic-square/problem/problem";

export type MagicSquareDifficulty = DifficultyLevel;

export const MAGIC_SQUARE_DIFFICULTY_MODEL_VERSION = "reading-v8";

export const MAGIC_SQUARE_SWEEP_LIMIT = 4;

const DEEP_PLACE_TIER2_SWEEPS = 3;

const LONG_LINE_TIER = 4;

type MagicSquareLevelReading = {
  tierMax: NumericRange;
  entry: boolean;
  deepPlace: boolean;
  firstPlaceDeep: boolean;
};

export const magicSquareLevelReadings = {
  "1": {
    tierMax: { minimum: 1, maximum: 1 },
    entry: true,
    deepPlace: false,
    firstPlaceDeep: false,
  },
  "2": {
    tierMax: { minimum: 2, maximum: 2 },
    entry: true,
    deepPlace: false,
    firstPlaceDeep: false,
  },
  "3": {
    tierMax: { minimum: 2, maximum: 2 },
    entry: false,
    deepPlace: false,
    firstPlaceDeep: false,
  },
  "4": {
    tierMax: { minimum: 2, maximum: 3 },
    entry: false,
    deepPlace: true,
    firstPlaceDeep: false,
  },
  "5": {
    tierMax: { minimum: 2, maximum: 3 },
    entry: false,
    deepPlace: true,
    firstPlaceDeep: true,
  },
} as const satisfies Record<MagicSquareDifficulty, MagicSquareLevelReading>;

export const magicSquareLevelBoardSizes = {
  "1": { minimum: 4, maximum: 4 },
  "2": { minimum: 4, maximum: 5 },
  "3": { minimum: 5, maximum: 6 },
  "4": { minimum: 5, maximum: 6 },
  "5": { minimum: 5, maximum: 6 },
} as const satisfies Record<
  MagicSquareDifficulty,
  NumericRange<MagicSquareBoardSize>
>;

type MagicSquareLevelBand = {
  tier2SweepsMax?: NumericRange;
  firstPlaces?: readonly { tier: number; sweeps: NumericRange }[];
  deepPlaceTier2Sweeps?: number;
};

export const magicSquareLevelBands = {
  "1": {},
  "2": { tier2SweepsMax: { minimum: 0, maximum: 1 } },
  "3": { tier2SweepsMax: { minimum: 0, maximum: 1 } },
  "4": {
    firstPlaces: [{ tier: 2, sweeps: { minimum: 1, maximum: 1 } }],
    deepPlaceTier2Sweeps: 4,
  },
  "5": {
    firstPlaces: [
      { tier: 3, sweeps: { minimum: 2, maximum: Number.POSITIVE_INFINITY } },
      { tier: 2, sweeps: { minimum: 4, maximum: Number.POSITIVE_INFINITY } },
    ],
  },
} as const satisfies Record<MagicSquareDifficulty, MagicSquareLevelBand>;

type MagicSquareReadingOutOfRangeReason =
  | "requires-trial"
  | "long-line"
  | "too-deep"
  | "unlisted-combination"
  | "size-not-allowed"
  | "virtual-shortcut";

export type MagicSquareReadingLevel =
  | { level: MagicSquareDifficulty }
  | { level: null; reason: MagicSquareReadingOutOfRangeReason };

export type MagicSquareOutOfRangeReason =
  | MagicSquareReadingOutOfRangeReason
  | "not-minimal"
  | "near-boundary"
  | "reading-dependent";

export function hasMagicSquareDeepPlace(
  features: MagicSquareReadingFeatures,
): boolean {
  return (
    features.tier2SweepsMax >= DEEP_PLACE_TIER2_SWEEPS ||
    features.tier3PlaceCount >= 1
  );
}

export function isMagicSquareFirstPlaceDeep(
  features: MagicSquareReadingFeatures,
): boolean {
  return (
    features.firstTier >= 3 ||
    (features.firstTier === 2 &&
      features.firstSweeps >= DEEP_PLACE_TIER2_SWEEPS)
  );
}

function matchesLevelReading(
  features: MagicSquareReadingFeatures,
  level: MagicSquareLevelReading,
): boolean {
  return (
    isInNumericRange(features.tierMax, level.tierMax) &&
    features.entryCellCount >= 1 === level.entry &&
    hasMagicSquareDeepPlace(features) === level.deepPlace &&
    isMagicSquareFirstPlaceDeep(features) === level.firstPlaceDeep
  );
}

export function classifyMagicSquareReading(
  features: MagicSquareReadingFeatures,
  sweepLimit: number | null,
): MagicSquareReadingLevel {
  if (features.status !== "solved") {
    return { level: null, reason: "requires-trial" };
  }
  if (features.tierMax >= LONG_LINE_TIER) {
    return { level: null, reason: "long-line" };
  }
  if (
    sweepLimit !== null &&
    (features.tier2SweepsMax > sweepLimit ||
      features.tier3SweepsMax > sweepLimit)
  ) {
    return { level: null, reason: "too-deep" };
  }
  const level = difficultyLevels.find(({ id }) =>
    matchesLevelReading(features, magicSquareLevelReadings[id]),
  )?.id;
  return level ? { level } : { level: null, reason: "unlisted-combination" };
}

export function classifyMagicSquareReadingOnBoard(
  features: MagicSquareReadingFeatures,
  measureVirtual: () => MagicSquareReadingFeatures | null,
  {
    sweepLimit,
    boardSize,
  }: { sweepLimit: number | null; boardSize: number | null },
): MagicSquareReadingLevel {
  const reading = classifyMagicSquareReading(features, sweepLimit);
  if (reading.level === null) {
    return reading;
  }
  if (
    boardSize !== null &&
    !isInNumericRange(boardSize, magicSquareLevelBoardSizes[reading.level])
  ) {
    return { level: null, reason: "size-not-allowed" };
  }
  const virtual = measureVirtual();
  if (virtual?.status === "solved") {
    const { level } = classifyMagicSquareReading(virtual, sweepLimit);
    if (level !== null && Number(level) < Number(reading.level)) {
      return { level: null, reason: "virtual-shortcut" };
    }
  }
  return reading;
}

export function isInMagicSquareLevelBand(
  features: MagicSquareReadingFeatures,
  difficulty: MagicSquareDifficulty,
): boolean {
  const band: MagicSquareLevelBand = magicSquareLevelBands[difficulty];
  return (
    (band.tier2SweepsMax === undefined ||
      isInNumericRange(features.tier2SweepsMax, band.tier2SweepsMax)) &&
    (band.firstPlaces === undefined ||
      band.firstPlaces.some(
        ({ tier, sweeps }) =>
          features.firstTier === tier &&
          isInNumericRange(features.firstSweeps, sweeps),
      )) &&
    (band.deepPlaceTier2Sweeps === undefined ||
      features.tier3PlaceCount >= 1 ||
      features.tier2SweepsMax >= band.deepPlaceTier2Sweeps)
  );
}

type AnalyzedMagicSquareDifficulty = Extract<
  MagicSquareDifficultyAnalysis,
  { status: "analyzed" }
>;

export function findMagicSquareDisagreeingReading(
  analysis: AnalyzedMagicSquareDifficulty,
  difficulty: MagicSquareDifficulty,
): string | null {
  for (const reading of analysis.listAlternativeReadings()) {
    const { level } = classifyMagicSquareReadingOnBoard(
      reading.features,
      reading.measureVirtual,
      { sweepLimit: null, boardSize: null },
    );
    if (level !== difficulty) {
      return reading.id;
    }
  }
  return null;
}

export type MagicSquareDifficultyAssessment = DifficultyAssessment<{
  classified: NoAssessmentDetail;
  outOfRange:
    | { reason: Exclude<MagicSquareOutOfRangeReason, "reading-dependent"> }
    | { reason: "reading-dependent"; readingId: string };
  unsupported: never;
  invalid: NoAssessmentDetail;
}>;

export function assessMagicSquareDifficulty(
  analysis: MagicSquareDifficultyAnalysis,
): MagicSquareDifficultyAssessment {
  if (analysis.status === "invalid") {
    return { status: "invalid" };
  }
  const { features } = analysis;
  const base = classifyMagicSquareReadingOnBoard(
    features.reading,
    () => features.virtualReading,
    { sweepLimit: MAGIC_SQUARE_SWEEP_LIMIT, boardSize: features.boardSize },
  );
  if (base.level === null) {
    return { status: "out-of-range", reason: base.reason };
  }
  if (base.level === "1" && !features.tier1Minimal) {
    return { status: "out-of-range", reason: "not-minimal" };
  }
  if (!isInMagicSquareLevelBand(features.reading, base.level)) {
    return { status: "out-of-range", reason: "near-boundary" };
  }
  const readingId = findMagicSquareDisagreeingReading(analysis, base.level);
  if (readingId !== null) {
    return { status: "out-of-range", reason: "reading-dependent", readingId };
  }
  return { status: "classified", difficulty: base.level };
}
