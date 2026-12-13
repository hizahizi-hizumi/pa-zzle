export const difficultyLevels = [
  { id: "1", label: "レベル 1" },
  { id: "2", label: "レベル 2" },
  { id: "3", label: "レベル 3" },
  { id: "4", label: "レベル 4" },
  { id: "5", label: "レベル 5" },
] as const;

export type DifficultyLevel = (typeof difficultyLevels)[number]["id"];

const legacyDifficulties = [
  { id: "easy", label: "かんたん" },
  { id: "normal", label: "ふつう" },
  { id: "hard", label: "むずかしい" },
] as const;

export type LegacyDifficulty = (typeof legacyDifficulties)[number]["id"];

export type RecordedDifficulty = DifficultyLevel | LegacyDifficulty;

export function parseDifficultyLevel(
  value: string | undefined,
): DifficultyLevel | undefined {
  return difficultyLevels.find((level) => level.id === value)?.id;
}

export function parseLegacyDifficulty(
  value: string | undefined,
): LegacyDifficulty | undefined {
  return legacyDifficulties.find((difficulty) => difficulty.id === value)?.id;
}

export function parseRecordedDifficulty(
  value: string | undefined,
): RecordedDifficulty | undefined {
  return parseDifficultyLevel(value) ?? parseLegacyDifficulty(value);
}

export function getDifficultyLabel(difficulty: RecordedDifficulty): string {
  return (
    [...difficultyLevels, ...legacyDifficulties].find(
      (option) => option.id === difficulty,
    )?.label ?? difficulty
  );
}

export type NumericRange<T extends number = number> = {
  minimum: T;
  maximum: T;
  excludesMinimum?: true;
};

export function isInNumericRange(
  value: number,
  { minimum, maximum, excludesMinimum }: NumericRange,
): boolean {
  return (
    (excludesMinimum ? minimum < value : minimum <= value) && value <= maximum
  );
}

export type NoAssessmentDetail = Record<never, never>;

type DifficultyAssessmentDetails = {
  classified: object;
  outOfRange: { reason: string };
  unsupported: object;
  invalid: object;
};

export type DifficultyAssessment<T extends DifficultyAssessmentDetails> =
  | ({ status: "classified"; difficulty: DifficultyLevel } & T["classified"])
  | ({ status: "out-of-range" } & T["outOfRange"])
  | ({ status: "unsupported" } & T["unsupported"])
  | ({ status: "invalid" } & T["invalid"]);
